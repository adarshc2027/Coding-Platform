import { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { NavLink, useParams } from 'react-router';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import axiosClient, { extractErrorMessage } from '../utils/axiosClient';
import SubmissionHistory from '../components/SubmissionHistory';
import ChatAi from '../components/ChatAi';
import Editorial from '../components/Editorial';

const langMap = {
  cpp: 'C++',
  java: 'Java',
  javascript: 'JavaScript',
};

function getStarterCode(problemData, language) {
  const targetLabel = langMap[language]?.toLowerCase();
  const entry = problemData?.startCode?.find(
    (sc) => sc.language?.toLowerCase() === targetLabel
  );
  return entry?.initialCode || '';
}

const ProblemPage = () => {
  const [problem, setProblem] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState('javascript');
  const [codeByLang, setCodeByLang] = useState({});
  const [problemLoading, setProblemLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [activeLeftTab, setActiveLeftTab] = useState('description');
  const [activeRightTab, setActiveRightTab] = useState('code');
  const editorRef = useRef(null);
  const { problemId } = useParams();

  useEffect(() => {
    let active = true;

    const fetchProblem = async () => {
      setProblemLoading(true);
      setFetchError(null);
      try {
        const response = await axiosClient.get(`/problem/problemById/${problemId}`);
        if (!active) return;

        const loadedProblem = response.data;
        setProblem(loadedProblem);
        setCodeByLang({
          javascript: getStarterCode(loadedProblem, 'javascript'),
          java: getStarterCode(loadedProblem, 'java'),
          cpp: getStarterCode(loadedProblem, 'cpp'),
        });
      } catch (error) {
        if (!active) return;
        setFetchError(extractErrorMessage(error, 'Failed to load problem'));
      } finally {
        if (active) setProblemLoading(false);
      }
    };

    fetchProblem();
    return () => {
      active = false;
    };
  }, [problemId]);

  const currentCode = codeByLang[selectedLanguage] ?? '';

  const handleEditorChange = (value) => {
    setCodeByLang((prev) => ({
      ...prev,
      [selectedLanguage]: value || '',
    }));
  };

  const handleResetCode = () => {
    if (!problem) return;
    setCodeByLang((prev) => ({
      ...prev,
      [selectedLanguage]: getStarterCode(problem, selectedLanguage),
    }));
  };

  const handleEditorDidMount = (editor) => {
    editorRef.current = editor;
  };

  const handleRun = async () => {
    setExecuting(true);
    setRunResult(null);

    try {
      const response = await axiosClient.post(`/submission/run/${problemId}`, {
        code: currentCode,
        language: selectedLanguage,
      });

      setRunResult(response.data);
      setActiveRightTab('testcase');
    } catch (error) {
      setRunResult({
        success: false,
        error: extractErrorMessage(error, 'Failed to run code'),
        testCases: [],
      });
      setActiveRightTab('testcase');
    } finally {
      setExecuting(false);
    }
  };

  const handleSubmitCode = async () => {
    setExecuting(true);
    setSubmitResult(null);

    try {
      const response = await axiosClient.post(`/submission/submit/${problemId}`, {
        code: currentCode,
        language: selectedLanguage,
      });

      setSubmitResult(response.data);
      setActiveRightTab('result');
    } catch (error) {
      setSubmitResult({
        accepted: false,
        error: extractErrorMessage(error, 'Submission failed'),
        passedTestCases: 0,
        totalTestCases: 0,
      });
      setActiveRightTab('result');
    } finally {
      setExecuting(false);
    }
  };

  const getLanguageForMonaco = (lang) => {
    switch (lang) {
      case 'javascript':
        return 'javascript';
      case 'java':
        return 'java';
      case 'cpp':
        return 'cpp';
      default:
        return 'javascript';
    }
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'easy':
        return 'text-green-500';
      case 'medium':
        return 'text-yellow-500';
      case 'hard':
        return 'text-red-500';
      default:
        return 'text-gray-500';
    }
  };

  if (problemLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  if (fetchError || !problem) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-base-200">
        <div className="card bg-base-100 shadow-xl max-w-md w-full p-6 text-center space-y-4">
          <h2 className="text-xl font-bold text-error">Unable to load problem</h2>
          <p className="text-base-content/70">{fetchError || 'Problem not found'}</p>
          <NavLink to="/" className="btn btn-primary">
            Back to Problems
          </NavLink>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-base-100">
      {/* Top Bar */}
      <header className="navbar bg-base-200 border-b border-base-300 px-4 min-h-12">
        <div className="flex-1 flex items-center gap-3">
          <NavLink to="/" className="btn btn-ghost btn-sm gap-1">
            <ArrowLeft size={16} />
            Problems
          </NavLink>
          <span className="font-semibold truncate">{problem.title}</span>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Panel */}
        <div className="w-full lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-base-300 min-h-96">
          <div className="tabs tabs-bordered bg-base-200 px-4 overflow-x-auto flex-nowrap">
            <button
              className={`tab ${activeLeftTab === 'description' ? 'tab-active' : ''}`}
              onClick={() => setActiveLeftTab('description')}
            >
              Description
            </button>
            <button
              className={`tab ${activeLeftTab === 'editorial' ? 'tab-active' : ''}`}
              onClick={() => setActiveLeftTab('editorial')}
            >
              Editorial
            </button>
            <button
              className={`tab ${activeLeftTab === 'solutions' ? 'tab-active' : ''}`}
              onClick={() => setActiveLeftTab('solutions')}
            >
              Solutions
            </button>
            <button
              className={`tab ${activeLeftTab === 'submissions' ? 'tab-active' : ''}`}
              onClick={() => setActiveLeftTab('submissions')}
            >
              Submissions
            </button>
            <button
              className={`tab ${activeLeftTab === 'chatAI' ? 'tab-active' : ''}`}
              onClick={() => setActiveLeftTab('chatAI')}
            >
              ChatAI
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {activeLeftTab === 'description' && (
              <div>
                <div className="flex flex-wrap items-center gap-3 mb-6">
                  <h1 className="text-2xl font-bold">{problem.title}</h1>
                  <div className={`badge badge-outline ${getDifficultyColor(problem.difficulty)}`}>
                    {problem.difficulty?.charAt(0).toUpperCase() + problem.difficulty?.slice(1)}
                  </div>
                  <div className="badge badge-primary">{problem.tags}</div>
                </div>

                <div className="prose max-w-none">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {problem.description}
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="text-lg font-semibold mb-4">Examples:</h3>
                  <div className="space-y-4">
                    {problem.visibleTestCases?.map((example, index) => (
                      <div key={index} className="bg-base-200 p-4 rounded-lg">
                        <h4 className="font-semibold mb-2">Example {index + 1}:</h4>
                        <div className="space-y-2 text-sm font-mono">
                          <div>
                            <strong>Input:</strong> {example.input}
                          </div>
                          <div>
                            <strong>Output:</strong> {example.output}
                          </div>
                          <div>
                            <strong>Explanation:</strong> {example.explanation}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeLeftTab === 'editorial' && (
              <div className="prose max-w-none">
                <h2 className="text-xl font-bold mb-4">Editorial</h2>
                <Editorial
                  secureUrl={problem.secureUrl}
                  thumbnailUrl={problem.thumbnailUrl}
                  duration={problem.duration}
                />
              </div>
            )}

            {activeLeftTab === 'solutions' && (
              <div>
                <h2 className="text-xl font-bold mb-4">Solutions</h2>
                {problem.referenceSolution?.length > 0 ? (
                  <div className="space-y-6">
                    {problem.referenceSolution.map((solution, index) => (
                      <div key={index} className="border border-base-300 rounded-lg">
                        <div className="bg-base-200 px-4 py-2 rounded-t-lg">
                          <h3 className="font-semibold">
                            {problem.title} - {solution.language}
                          </h3>
                        </div>
                        <div className="p-4">
                          <pre className="bg-base-300 p-4 rounded text-sm overflow-x-auto">
                            <code>{solution.completeCode}</code>
                          </pre>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-base-content/60">No reference solutions available yet.</p>
                )}
              </div>
            )}

            {activeLeftTab === 'submissions' && (
              <div>
                <SubmissionHistory problemId={problemId} />
              </div>
            )}

            {activeLeftTab === 'chatAI' && (
              <div className="prose max-w-none">
                <h2 className="text-xl font-bold mb-4">AI Tutor</h2>
                <ChatAi problem={problem} />
              </div>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className="w-full lg:w-1/2 flex flex-col min-h-96">
          <div className="tabs tabs-bordered bg-base-200 px-4">
            <button
              className={`tab ${activeRightTab === 'code' ? 'tab-active' : ''}`}
              onClick={() => setActiveRightTab('code')}
            >
              Code
            </button>
            <button
              className={`tab ${activeRightTab === 'testcase' ? 'tab-active' : ''}`}
              onClick={() => setActiveRightTab('testcase')}
            >
              Testcase
            </button>
            <button
              className={`tab ${activeRightTab === 'result' ? 'tab-active' : ''}`}
              onClick={() => setActiveRightTab('result')}
            >
              Result
            </button>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            {activeRightTab === 'code' && (
              <div className="flex-1 flex flex-col">
                <div className="flex justify-between items-center p-3 border-b border-base-300">
                  <div className="flex gap-2">
                    {['javascript', 'java', 'cpp'].map((lang) => (
                      <button
                        key={lang}
                        className={`btn btn-sm ${selectedLanguage === lang ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setSelectedLanguage(lang)}
                      >
                        {langMap[lang]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm gap-1"
                    onClick={handleResetCode}
                    title="Reset to starter code"
                  >
                    <RotateCcw size={14} />
                    Reset
                  </button>
                </div>

                <div className="flex-1 min-h-72">
                  <Editor
                    height="100%"
                    language={getLanguageForMonaco(selectedLanguage)}
                    value={currentCode}
                    onChange={handleEditorChange}
                    onMount={handleEditorDidMount}
                    theme="vs-dark"
                    options={{
                      fontSize: 14,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      tabSize: 2,
                      insertSpaces: true,
                      wordWrap: 'on',
                      lineNumbers: 'on',
                      glyphMargin: false,
                      folding: true,
                      lineDecorationsWidth: 10,
                      lineNumbersMinChars: 3,
                      renderLineHighlight: 'line',
                      selectOnLineNumbers: true,
                      roundedSelection: false,
                      readOnly: false,
                      cursorStyle: 'line',
                      mouseWheelZoom: true,
                    }}
                  />
                </div>

                <div className="p-4 border-t border-base-300 flex justify-between">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setActiveRightTab('testcase')}
                  >
                    Console
                  </button>
                  <div className="flex gap-2">
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={handleRun}
                      disabled={executing}
                    >
                      {executing ? 'Running...' : 'Run'}
                    </button>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={handleSubmitCode}
                      disabled={executing}
                    >
                      {executing ? 'Submitting...' : 'Submit'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeRightTab === 'testcase' && (
              <div className="flex-1 p-4 overflow-y-auto">
                <h3 className="font-semibold mb-4">Test Results</h3>
                {runResult ? (
                  <div className={`alert ${runResult.success ? 'alert-success' : 'alert-error'} mb-4 items-start`}>
                    <div className="w-full">
                      {runResult.success ? (
                        <div>
                          <h4 className="font-bold">All test cases passed!</h4>
                          <p className="text-sm mt-2">Runtime: {runResult.runtime} sec</p>
                          <p className="text-sm">Memory: {runResult.memory} KB</p>
                        </div>
                      ) : (
                        <div>
                          <h4 className="font-bold">{runResult.error || 'Test case failed'}</h4>
                        </div>
                      )}

                      {Array.isArray(runResult.testCases) && runResult.testCases.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {runResult.testCases.map((tc, i) => (
                            <div key={i} className="bg-base-100 text-base-content p-3 rounded text-xs">
                              <div className="font-mono space-y-1">
                                <div>
                                  <strong>Input:</strong> {tc.stdin}
                                </div>
                                <div>
                                  <strong>Expected:</strong> {tc.expected_output}
                                </div>
                                <div>
                                  <strong>Output:</strong> {tc.stdout ?? ''}
                                </div>
                                {(tc.compile_output || tc.stderr) && (
                                  <div className="text-error whitespace-pre-wrap">
                                    <strong>Error:</strong> {tc.compile_output || tc.stderr}
                                  </div>
                                )}
                                <div className={tc.status_id === 3 ? 'text-green-600' : 'text-red-600'}>
                                  {tc.status_id === 3
                                    ? 'Passed'
                                    : tc.status?.description || 'Failed'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-base-content/60">
                    Click &quot;Run&quot; to test your code with the example test cases.
                  </div>
                )}
              </div>
            )}

            {activeRightTab === 'result' && (
              <div className="flex-1 p-4 overflow-y-auto">
                <h3 className="font-semibold mb-4">Submission Result</h3>
                {submitResult ? (
                  <div className={`alert ${submitResult.accepted ? 'alert-success' : 'alert-error'}`}>
                    <div>
                      {submitResult.accepted ? (
                        <div>
                          <h4 className="font-bold text-lg">Accepted</h4>
                          <div className="mt-4 space-y-1">
                            <p>
                              Test Cases Passed: {submitResult.passedTestCases}/
                              {submitResult.totalTestCases}
                            </p>
                            <p>Runtime: {submitResult.runtime} sec</p>
                            <p>Memory: {submitResult.memory} KB</p>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <h4 className="font-bold text-lg">
                            {submitResult.error || 'Wrong Answer'}
                          </h4>
                          <div className="mt-4 space-y-1">
                            <p>
                              Test Cases Passed: {submitResult.passedTestCases ?? 0}/
                              {submitResult.totalTestCases ?? 0}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-base-content/60">
                    Click &quot;Submit&quot; to submit your solution for evaluation.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProblemPage;
