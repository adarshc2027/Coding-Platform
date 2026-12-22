import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import axiosClient, { extractErrorMessage } from '../utils/axiosClient';
import { Send } from 'lucide-react';

function ChatAi({ problem }) {
  const [messages, setMessages] = useState([
    {
      role: 'model',
      isGreeting: true,
      parts: [
        {
          text: `Hi! I'm your DSA tutor for "${problem?.title || 'this problem'}". Ask me for hints, edge cases, complexity analysis, or code review.`,
        },
      ],
    },
  ]);
  const [isSending, setIsSending] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm();
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const onSubmit = async (data) => {
    const trimmed = data.message?.trim();
    if (!trimmed || isSending) return;

    const userMessage = { role: 'user', parts: [{ text: trimmed }] };
    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    reset();
    setIsSending(true);

    try {
      const apiMessages = updatedMessages
        .filter((msg) => !msg.isGreeting && !msg.isError)
        .map(({ role, parts }) => ({ role, parts }));

      const response = await axiosClient.post('/ai/chat', {
        messages: apiMessages,
        title: problem.title,
        description: problem.description,
        testCases: problem.visibleTestCases,
        startCode: problem.startCode,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          parts: [{ text: response.data.message }],
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          isError: true,
          parts: [{ text: extractErrorMessage(error, 'Unable to reach AI tutor right now.') }],
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-[70vh] min-h-96 border border-base-300 rounded-lg">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`chat ${msg.role === 'user' ? 'chat-end' : 'chat-start'}`}
          >
            <div
              className={`chat-bubble whitespace-pre-wrap ${
                msg.isError
                  ? 'chat-bubble-error'
                  : msg.role === 'user'
                    ? 'chat-bubble-primary'
                    : 'bg-base-200 text-base-content'
              }`}
            >
              {msg.parts[0].text}
            </div>
          </div>
        ))}
        {isSending && (
          <div className="chat chat-start">
            <div className="chat-bubble bg-base-200 text-base-content">
              <span className="loading loading-dots loading-sm"></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="p-3 bg-base-100 border-t border-base-300"
      >
        <div className="flex items-center gap-2">
          <input
            placeholder="Ask for a hint, explanation, or code review..."
            className="input input-bordered flex-1"
            disabled={isSending}
            {...register('message', { required: true, minLength: 2 })}
          />
          <button
            type="submit"
            className="btn btn-primary btn-square"
            disabled={Boolean(errors.message) || isSending}
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}

export default ChatAi;
