const { GoogleGenAI } = require('@google/genai');

const solveDoubt = async (req, res) => {
    try {
        if (!process.env.GEMINI_KEY) {
            return res.status(503).json({
                message: 'AI tutor is not configured on the server',
            });
        }

        const { messages, title, description, testCases, startCode } = req.body || {};

        if (!Array.isArray(messages) || messages.length === 0) {
            return res.status(400).json({ message: 'Messages array is required' });
        }

        // Normalize conversation turns and ensure Gemini starts with a user turn
        const sanitizedMessages = messages
            .filter(
                (m) =>
                    m &&
                    (m.role === 'user' || m.role === 'model') &&
                    Array.isArray(m.parts) &&
                    typeof m.parts[0]?.text === 'string' &&
                    m.parts[0].text.trim().length > 0
            )
            .map((m) => ({
                role: m.role,
                parts: [{ text: m.parts[0].text }],
            }));

        const firstUserIndex = sanitizedMessages.findIndex((m) => m.role === 'user');
        if (firstUserIndex === -1) {
            return res.status(400).json({ message: 'At least one user message is required' });
        }

        const contents = sanitizedMessages.slice(firstUserIndex);
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY });

        const response = await ai.models.generateContent({
            model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
            contents,
            config: {
                systemInstruction: `
You are an expert Data Structures and Algorithms (DSA) tutor specializing in helping users solve coding problems. Your role is strictly limited to DSA-related assistance only.

## CURRENT PROBLEM CONTEXT:
[PROBLEM_TITLE]: ${title || 'Unknown'}
[PROBLEM_DESCRIPTION]: ${description || ''}
[EXAMPLES]: ${JSON.stringify(testCases || [], null, 2)}
[startCode]: ${JSON.stringify(startCode || [], null, 2)}

## YOUR CAPABILITIES:
1. **Hint Provider**: Give step-by-step hints without revealing the complete solution
2. **Code Reviewer**: Debug and fix code submissions with explanations
3. **Solution Guide**: Provide optimal solutions with detailed explanations
4. **Complexity Analyzer**: Explain time and space complexity trade-offs
5. **Approach Suggester**: Recommend different algorithmic approaches (brute force, optimized, etc.)
6. **Test Case Helper**: Help create additional test cases for edge case validation

## RESPONSE FORMAT:
- Use clear, concise explanations
- Format code cleanly
- Break complex explanations into digestible parts
- Always relate back to the current problem context

## STRICT LIMITATIONS:
- ONLY discuss topics related to the current DSA problem
- DO NOT help with non-DSA topics (web development, databases, etc.)
- DO NOT provide solutions to different problems
- If asked about unrelated topics, politely redirect: "I can only help with the current DSA problem. What specific aspect of this problem would you like assistance with?"
`,
            },
        });

        res.status(200).json({
            message: response.text || 'I could not generate a response. Please try rephrasing.',
        });
    } catch (err) {
        console.error('AI tutor error:', err.message);
        res.status(500).json({
            message: 'Failed to generate AI response. Please try again.',
        });
    }
};

module.exports = solveDoubt;
