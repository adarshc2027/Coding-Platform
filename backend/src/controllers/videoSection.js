const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const Problem = require('../models/problem');
const SolutionVideo = require('../models/solutionVideo');

function isCloudinaryConfigured() {
    return Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET
    );
}

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const generateUploadSignature = async (req, res) => {
    try {
        if (!isCloudinaryConfigured()) {
            return res.status(503).json({ error: 'Video storage is not configured on the server' });
        }

        const { problemId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({ error: 'Invalid problem ID' });
        }

        const userId = req.result._id;
        const problem = await Problem.findById(problemId);
        if (!problem) {
            return res.status(404).json({ error: 'Problem not found' });
        }

        const timestamp = Math.round(Date.now() / 1000);
        const publicId = `leetcode-solutions/${problemId}/${userId}_${timestamp}`;

        const uploadParams = {
            timestamp,
            public_id: publicId,
        };

        const signature = cloudinary.utils.api_sign_request(
            uploadParams,
            process.env.CLOUDINARY_API_SECRET
        );

        res.json({
            signature,
            timestamp,
            public_id: publicId,
            api_key: process.env.CLOUDINARY_API_KEY,
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            upload_url: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload`,
        });
    } catch (error) {
        console.error('Error generating upload signature:', error.message);
        res.status(500).json({ error: 'Failed to generate upload credentials' });
    }
};

const saveVideoMetadata = async (req, res) => {
    try {
        if (!isCloudinaryConfigured()) {
            return res.status(503).json({ error: 'Video storage is not configured on the server' });
        }

        const { problemId, cloudinaryPublicId, secureUrl, duration } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({ error: 'Invalid problem ID' });
        }

        if (!cloudinaryPublicId || !secureUrl) {
            return res.status(400).json({ error: 'Video upload details are required' });
        }

        const userId = req.result._id;

        const cloudinaryResource = await cloudinary.api.resource(cloudinaryPublicId, {
            resource_type: 'video',
        });

        if (!cloudinaryResource) {
            return res.status(400).json({ error: 'Video not found on Cloudinary' });
        }

        const existingVideo = await SolutionVideo.findOne({
            problemId,
            cloudinaryPublicId,
        });

        if (existingVideo) {
            return res.status(409).json({ error: 'Video already exists' });
        }

        // Replace any previous video editorial for this problem cleanly
        const previousVideos = await SolutionVideo.find({ problemId });
        for (const oldVideo of previousVideos) {
            try {
                await cloudinary.uploader.destroy(oldVideo.cloudinaryPublicId, {
                    resource_type: 'video',
                    invalidate: true,
                });
            } catch (cleanupErr) {
                console.error('Previous video cleanup warning:', cleanupErr.message);
            }
        }
        if (previousVideos.length > 0) {
            await SolutionVideo.deleteMany({ problemId });
        }

        const thumbnailUrl = cloudinary.url(cloudinaryResource.public_id, {
            resource_type: 'video',
            format: 'jpg',
            transformation: [
                { width: 400, height: 225, crop: 'fill' },
                { quality: 'auto' },
                { start_offset: 'auto' },
            ],
        });

        const videoSolution = await SolutionVideo.create({
            problemId,
            userId,
            cloudinaryPublicId,
            secureUrl,
            duration: cloudinaryResource.duration || duration || 0,
            thumbnailUrl,
        });

        res.status(201).json({
            message: 'Video solution saved successfully',
            videoSolution: {
                id: videoSolution._id,
                thumbnailUrl: videoSolution.thumbnailUrl,
                duration: videoSolution.duration,
                uploadedAt: videoSolution.createdAt,
            },
        });
    } catch (error) {
        console.error('Error saving video metadata:', error.message);
        res.status(500).json({ error: 'Failed to save video metadata' });
    }
};

const deleteVideo = async (req, res) => {
    try {
        const { problemId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({ error: 'Invalid problem ID' });
        }

        const video = await SolutionVideo.findOneAndDelete({ problemId });
        if (!video) {
            return res.status(404).json({ error: 'No video editorial found for this problem' });
        }

        if (isCloudinaryConfigured() && video.cloudinaryPublicId) {
            await cloudinary.uploader.destroy(video.cloudinaryPublicId, {
                resource_type: 'video',
                invalidate: true,
            });
        }

        res.json({ message: 'Video deleted successfully' });
    } catch (error) {
        console.error('Error deleting video:', error.message);
        res.status(500).json({ error: 'Failed to delete video' });
    }
};

module.exports = { generateUploadSignature, saveVideoMetadata, deleteVideo };
