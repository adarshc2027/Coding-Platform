const mongoose = require('mongoose');
const Problem = require('../models/problem');
const Submission = require('../models/submission');
const User = require('../models/user');
const { getLanguageById, runJudge0TestCases } = require('../utils/problemUtility');

function normalizeLanguage(language) {
    if (typeof language !== 'string') return '';
    const lower = language.trim().toLowerCase();
    return lower === 'cpp' ? 'c++' : lower;
}

const submitCode = async (req, res) => {
    try {
        const userId = req.result._id;
        const problemId = req.params.id;
        const { code, language: rawLanguage } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        if (!userId || !code || !rawLanguage) {
            return res.status(400).json({ message: 'Code and language are required' });
        }

        const language = normalizeLanguage(rawLanguage);
        const languageId = getLanguageById(language);
        if (!languageId) {
            return res.status(400).json({ message: `Unsupported language: ${rawLanguage}` });
        }

        const problem = await Problem.findById(problemId);
        if (!problem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        if (!Array.isArray(problem.hiddenTestCases) || problem.hiddenTestCases.length === 0) {
            return res.status(400).json({ message: 'Problem has no hidden test cases configured' });
        }

        const submittedResult = await Submission.create({
            userId,
            problemId,
            code,
            language,
            status: 'pending',
            testCasesTotal: problem.hiddenTestCases.length,
        });

        try {
            const evaluation = await runJudge0TestCases(
                code,
                languageId,
                problem.hiddenTestCases
            );

            submittedResult.status = evaluation.status;
            submittedResult.testCasesPassed = evaluation.testCasesPassed;
            submittedResult.errorMessage = evaluation.errorMessage || '';
            submittedResult.runtime = evaluation.runtime;
            submittedResult.memory = evaluation.memory;

            await submittedResult.save();

            if (evaluation.status === 'accepted') {
                await User.findByIdAndUpdate(userId, {
                    $addToSet: { problemSolved: problem._id },
                });
            }

            const accepted = evaluation.status === 'accepted';
            return res.status(201).json({
                accepted,
                status: evaluation.status,
                error: evaluation.errorMessage,
                totalTestCases: evaluation.totalTestCases,
                passedTestCases: evaluation.testCasesPassed,
                runtime: evaluation.runtime,
                memory: evaluation.memory,
            });
        } catch (execErr) {
            submittedResult.status = 'error';
            submittedResult.errorMessage = execErr.message || 'Code execution service error';
            await submittedResult.save();
            throw execErr;
        }
    } catch (err) {
        console.error('Submit code error:', err.message);
        res.status(500).json({
            message: err.message || 'Failed to evaluate submission',
        });
    }
};

const runCode = async (req, res) => {
    try {
        const userId = req.result._id;
        const problemId = req.params.id;
        const { code, language: rawLanguage } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(problemId)) {
            return res.status(400).json({ message: 'Invalid problem ID' });
        }

        if (!userId || !code || !rawLanguage) {
            return res.status(400).json({ message: 'Code and language are required' });
        }

        const language = normalizeLanguage(rawLanguage);
        const languageId = getLanguageById(language);
        if (!languageId) {
            return res.status(400).json({ message: `Unsupported language: ${rawLanguage}` });
        }

        const problem = await Problem.findById(problemId);
        if (!problem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        if (!Array.isArray(problem.visibleTestCases) || problem.visibleTestCases.length === 0) {
            return res.status(400).json({ message: 'Problem has no visible test cases configured' });
        }

        const evaluation = await runJudge0TestCases(
            code,
            languageId,
            problem.visibleTestCases
        );

        return res.status(200).json({
            success: evaluation.status === 'accepted',
            status: evaluation.status,
            error: evaluation.errorMessage,
            testCases: evaluation.testResult,
            runtime: evaluation.runtime,
            memory: evaluation.memory,
        });
    } catch (err) {
        console.error('Run code error:', err.message);
        res.status(500).json({
            message: err.message || 'Failed to run code',
        });
    }
};

module.exports = { submitCode, runCode };
