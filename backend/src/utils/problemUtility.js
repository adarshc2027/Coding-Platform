const axios = require('axios');

const MAX_POLL_ATTEMPTS = 25;
const POLL_INTERVAL_MS = 1000;

const getLanguageById = (lang) => {
    if (typeof lang !== 'string') return undefined;

    const language = {
        'c++': 54,
        cpp: 54,
        java: 62,
        javascript: 63,
    };

    return language[lang.trim().toLowerCase()];
};

function getJudge0Settings() {
    const baseUrl = (process.env.JUDGE0_URL || 'https://judge0-ce.p.rapidapi.com').replace(/\/+$/, '');
    const host = process.env.JUDGE0_HOST || 'judge0-ce.p.rapidapi.com';
    const apiKey = process.env.JUDGE0_KEY;

    const headers = {
        'Content-Type': 'application/json',
    };

    if (baseUrl.includes('rapidapi.com')) {
        if (!apiKey) {
            throw new Error('JUDGE0_KEY environment variable is required for Judge0 RapidAPI');
        }
        headers['x-rapidapi-key'] = apiKey;
        headers['x-rapidapi-host'] = host;
    } else if (apiKey) {
        headers['X-Auth-Token'] = apiKey;
    }

    return { baseUrl, headers };
}

const submitBatch = async (submissions) => {
    if (!Array.isArray(submissions) || submissions.length === 0) {
        throw new Error('At least one test case submission is required');
    }

    const { baseUrl, headers } = getJudge0Settings();

    const response = await axios.request({
        method: 'POST',
        url: `${baseUrl}/submissions/batch`,
        params: {
            base64_encoded: 'false',
        },
        headers,
        data: {
            submissions,
        },
        timeout: 15000,
    });

    if (!Array.isArray(response.data)) {
        throw new Error('Unexpected response from code execution service');
    }

    return response.data;
};

const waiting = (timer) => new Promise((resolve) => setTimeout(resolve, timer));

const submitToken = async (resultToken) => {
    if (!Array.isArray(resultToken) || resultToken.length === 0) {
        throw new Error('Submission tokens are missing');
    }

    const { baseUrl, headers } = getJudge0Settings();

    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
        const response = await axios.request({
            method: 'GET',
            url: `${baseUrl}/submissions/batch`,
            params: {
                tokens: resultToken.join(','),
                base64_encoded: 'false',
                fields: '*',
            },
            headers,
            timeout: 15000,
        });

        const submissions = response.data?.submissions;
        if (!Array.isArray(submissions)) {
            throw new Error('Unexpected polling response from code execution service');
        }

        const isResultObtained = submissions.every((r) => r && r.status_id > 2);
        if (isResultObtained) {
            return submissions;
        }

        await waiting(POLL_INTERVAL_MS);
    }

    throw new Error('Code execution timed out while waiting for results');
};

async function runJudge0TestCases(sourceCode, languageId, testCases) {
    const submissions = testCases.map((testcase) => ({
        source_code: sourceCode,
        language_id: languageId,
        stdin: testcase.input,
        expected_output: testcase.output,
    }));

    const submitResult = await submitBatch(submissions);
    const tokens = submitResult.map((value) => value.token).filter(Boolean);
    const testResult = await submitToken(tokens);

    let testCasesPassed = 0;
    let runtime = 0;
    let memory = 0;
    let status = 'accepted';
    let errorMessage = null;

    for (const test of testResult) {
        if (test.status_id === 3) {
            testCasesPassed += 1;
            const parsedTime = parseFloat(test.time);
            if (Number.isFinite(parsedTime)) {
                runtime += parsedTime;
            }
            const parsedMemory = Number(test.memory);
            if (Number.isFinite(parsedMemory)) {
                memory = Math.max(memory, parsedMemory);
            }
        } else {
            // Judge0 status_id 4 = Wrong Answer; >= 5 = TLE / Compilation / Runtime errors
            if (test.status_id === 4) {
                if (status === 'accepted') {
                    status = 'wrong';
                }
            } else {
                status = 'error';
            }

            if (!errorMessage) {
                errorMessage =
                    test.compile_output ||
                    test.stderr ||
                    test.message ||
                    test.status?.description ||
                    'Execution failed';
            }
        }
    }

    return {
        testResult,
        testCasesPassed,
        totalTestCases: testCases.length,
        runtime: Number(runtime.toFixed(4)),
        memory,
        status,
        errorMessage,
    };
}

module.exports = {
    getLanguageById,
    submitBatch,
    submitToken,
    runJudge0TestCases,
};
