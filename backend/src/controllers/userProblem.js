const mongoose = require('mongoose');
const cloudinary = require('cloudinary').v2;
const { getLanguageById, runJudge0TestCases } = require('../utils/problemUtility');
const Problem = require('../models/problem');
const User = require('../models/user');
const Submission = require('../models/submission');
const SolutionVideo = require('../models/solutionVideo');

function pickProblemFields(body) {
    return {
        title: body.title,
        description: body.description,
        difficulty: body.difficulty,
        tags: body.tags,
        visibleTestCases: body.visibleTestCases,
        hiddenTestCases: body.hiddenTestCases,
        startCode: body.startCode,
        referenceSolution: body.referenceSolution,
    };
}

async function verifyReferenceSolutions(referenceSolution, visibleTestCases) {
    if (!Array.isArray(referenceSolution) || referenceSolution.length === 0) {
        const err = new Error('Reference solutions are required');
        err.statusCode = 400;
        throw err;
    }

    if (!Array.isArray(visibleTestCases) || visibleTestCases.length === 0) {
        const err = new Error('At least one visible test case is required');
        err.statusCode = 400;
        throw err;
    }

    for (const { language, completeCode } of referenceSolution) {
        const languageId = getLanguageById(language);
        if (!languageId) {
            const err = new Error(`Unsupported reference solution language: ${language}`);
            err.statusCode = 400;
            throw err;
        }

        const evaluation = await runJudge0TestCases(completeCode, languageId, visibleTestCases);
        if (evaluation.status !== 'accepted') {
            const err = new Error(
                `Reference solution for ${language} failed visible test cases: ${evaluation.errorMessage || 'Wrong Answer'}`
            );
            err.statusCode = 400;
            throw err;
        }
    }
}

const createProblem = async (req, res) => {
    try {
        const problemData = pickProblemFields(req.body || {});
        await verifyReferenceSolutions(
            problemData.referenceSolution,
            problemData.visibleTestCases
        );

        const created = await Problem.create({
            ...problemData,
            problemCreator: req.result._id,
        });

        res.status(201).json({
            problem: created,
            message: 'Problem saved successfully',
        });
    } catch (err) {
        console.error('Create problem error:', err.message);
        const status = err.statusCode || (err.name === 'ValidationError' ? 400 : 500);
        res.status(status).json({ message: err.message || 'Failed to create problem' });
    }
};

const updateProblem = async (req, res) => {
    const { id } = req.params;

    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        const existingProblem = await Problem.findById(id);
        if (!existingProblem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        const problemData = pickProblemFields(req.body || {});
        await verifyReferenceSolutions(
            problemData.referenceSolution,
            problemData.visibleTestCases
        );

        const updatedProblem = await Problem.findByIdAndUpdate(
            id,
            problemData,
            { runValidators: true, new: true }
        );

        res.status(200).json({
            problem: updatedProblem,
            message: 'Problem updated successfully',
        });
    } catch (err) {
        console.error('Update problem error:', err.message);
        const status = err.statusCode || (err.name === 'ValidationError' ? 400 : 500);
        res.status(status).json({ message: err.message || 'Failed to update problem' });
    }
};

const deleteProblem = async (req, res) => {
    const { id } = req.params;

    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        const deletedProblem = await Problem.findByIdAndDelete(id);
        if (!deletedProblem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        // Clean up dependent records in parallel
        const videos = await SolutionVideo.find({ problemId: id });
        for (const video of videos) {
            if (video.cloudinaryPublicId && process.env.CLOUDINARY_CLOUD_NAME) {
                try {
                    await cloudinary.uploader.destroy(video.cloudinaryPublicId, {
                        resource_type: 'video',
                        invalidate: true,
                    });
                } catch (cloudErr) {
                    console.error('Cloudinary cleanup warning:', cloudErr.message);
                }
            }
        }

        await Promise.all([
            SolutionVideo.deleteMany({ problemId: id }),
            Submission.deleteMany({ problemId: id }),
            User.updateMany({}, { $pull: { problemSolved: id } }),
        ]);

        res.status(200).json({ message: 'Successfully deleted' });
    } catch (err) {
        console.error('Delete problem error:', err.message);
        res.status(500).json({ message: 'Failed to delete problem' });
    }
};

const getProblemById = async (req, res) => {
    const { id } = req.params;

    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        const problem = await Problem.findById(id).select(
            '_id title description difficulty tags visibleTestCases startCode referenceSolution'
        );

        if (!problem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        const video = await SolutionVideo.findOne({ problemId: id }).sort({ createdAt: -1 });

        if (video) {
            return res.status(200).json({
                ...problem.toObject(),
                secureUrl: video.secureUrl,
                thumbnailUrl: video.thumbnailUrl,
                duration: video.duration,
            });
        }

        res.status(200).json(problem);
    } catch (err) {
        console.error('Get problem by ID error:', err.message);
        res.status(500).json({ message: 'Failed to fetch problem' });
    }
};

const getProblemForAdmin = async (req, res) => {
    const { id } = req.params;

    try {
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        const problem = await Problem.findById(id);
        if (!problem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        res.status(200).json(problem);
    } catch (err) {
        console.error('Get admin problem error:', err.message);
        res.status(500).json({ message: 'Failed to fetch problem details' });
    }
};

const getAllProblem = async (req, res) => {
    try {
        const problems = await Problem.find({}).select('_id title difficulty tags');
        res.status(200).json(problems);
    } catch (err) {
        console.error('Get all problems error:', err.message);
        res.status(500).json({ message: 'Failed to fetch problems' });
    }
};

const solvedAllProblembyUser = async (req, res) => {
    try {
        const userId = req.result._id;
        const user = await User.findById(userId).populate({
            path: 'problemSolved',
            select: '_id title difficulty tags',
        });

        res.status(200).json(user?.problemSolved || []);
    } catch (err) {
        console.error('Solved problems error:', err.message);
        res.status(500).json({ message: 'Server error' });
    }
};

const submittedProblem = async (req, res) => {
    try {
        const userId = req.result._id;
        const problemId = req.params.pid;

        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        const submissions = await Submission.find({ userId, problemId }).sort({
            createdAt: -1,
        });

        res.status(200).json(submissions);
    } catch (err) {
        console.error('Submitted problem error:', err.message);
        res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = {
    createProblem,
    updateProblem,
    deleteProblem,
    getProblemById,
    getProblemForAdmin,
    getAllProblem,
    solvedAllProblembyUser,
    submittedProblem,
};
