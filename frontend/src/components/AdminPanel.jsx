import { useEffect, useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { NavLink, useNavigate, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import axiosClient, { extractErrorMessage } from '../utils/axiosClient';

const LANGUAGES = ['C++', 'Java', 'JavaScript'];

const problemSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().min(1, 'Description is required'),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  tags: z.enum(['array', 'linkedList', 'graph', 'dp']),
  visibleTestCases: z
    .array(
      z.object({
        input: z.string().min(1, 'Input is required'),
        output: z.string().min(1, 'Output is required'),
        explanation: z.string().min(1, 'Explanation is required'),
      })
    )
    .min(1, 'At least one visible test case required'),
  hiddenTestCases: z
    .array(
      z.object({
        input: z.string().min(1, 'Input is required'),
        output: z.string().min(1, 'Output is required'),
      })
    )
    .min(1, 'At least one hidden test case required'),
  startCode: z
    .array(
      z.object({
        language: z.enum(['C++', 'Java', 'JavaScript']),
        initialCode: z.string().min(1, 'Initial code is required'),
      })
    )
    .length(3, 'All three languages required'),
  referenceSolution: z
    .array(
      z.object({
        language: z.enum(['C++', 'Java', 'JavaScript']),
        completeCode: z.string().min(1, 'Complete code is required'),
      })
    )
    .length(3, 'All three languages required'),
});

const defaultFormValues = {
  title: '',
  description: '',
  difficulty: 'easy',
  tags: 'array',
  visibleTestCases: [{ input: '', output: '', explanation: '' }],
  hiddenTestCases: [{ input: '', output: '' }],
  startCode: LANGUAGES.map((language) => ({ language, initialCode: '' })),
  referenceSolution: LANGUAGES.map((language) => ({ language, completeCode: '' })),
};

function alignLanguageArray(items = [], valueKey) {
  return LANGUAGES.map((lang) => {
    const found = items.find((item) => item.language?.toLowerCase() === lang.toLowerCase());
    return {
      language: lang,
      [valueKey]: found?.[valueKey] || '',
    };
  });
}

function AdminPanel({ mode = 'create' }) {
  const navigate = useNavigate();
  const { problemId } = useParams();
  const isEditMode = mode === 'edit' && Boolean(problemId);

  const [loadingProblem, setLoadingProblem] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(problemSchema),
    defaultValues: defaultFormValues,
  });

  useEffect(() => {
    if (!isEditMode) return undefined;

    let active = true;
    const fetchProblem = async () => {
      setLoadingProblem(true);
      setSubmitError(null);
      try {
        const { data } = await axiosClient.get(`/problem/admin/problemById/${problemId}`);
        if (!active) return;

        reset({
          title: data.title || '',
          description: data.description || '',
          difficulty: data.difficulty || 'easy',
          tags: data.tags || 'array',
          visibleTestCases:
            data.visibleTestCases?.length > 0
              ? data.visibleTestCases.map(({ input, output, explanation }) => ({
                  input: input || '',
                  output: output || '',
                  explanation: explanation || '',
                }))
              : [{ input: '', output: '', explanation: '' }],
          hiddenTestCases:
            data.hiddenTestCases?.length > 0
              ? data.hiddenTestCases.map(({ input, output }) => ({
                  input: input || '',
                  output: output || '',
                }))
              : [{ input: '', output: '' }],
          startCode: alignLanguageArray(data.startCode, 'initialCode'),
          referenceSolution: alignLanguageArray(data.referenceSolution, 'completeCode'),
        });
      } catch (err) {
        if (!active) return;
        setSubmitError(extractErrorMessage(err, 'Failed to load problem details'));
      } finally {
        if (active) setLoadingProblem(false);
      }
    };

    fetchProblem();
    return () => {
      active = false;
    };
  }, [isEditMode, problemId, reset]);

  const {
    fields: visibleFields,
    append: appendVisible,
    remove: removeVisible,
  } = useFieldArray({
    control,
    name: 'visibleTestCases',
  });

  const {
    fields: hiddenFields,
    append: appendHidden,
    remove: removeHidden,
  } = useFieldArray({
    control,
    name: 'hiddenTestCases',
  });

  const onSubmit = async (data) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (isEditMode) {
        await axiosClient.put(`/problem/update/${problemId}`, data);
        navigate('/admin/update');
      } else {
        await axiosClient.post('/problem/create', data);
        navigate('/');
      }
    } catch (error) {
      setSubmitError(extractErrorMessage(error, 'Failed to save problem'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingProblem) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-4">
        <NavLink to={isEditMode ? '/admin/update' : '/admin'} className="btn btn-ghost btn-sm gap-2">
          <ArrowLeft size={16} />
          {isEditMode ? 'Back to Update List' : 'Back to Admin'}
        </NavLink>
      </div>

      <h1 className="text-3xl font-bold mb-6">
        {isEditMode ? 'Update Problem' : 'Create New Problem'}
      </h1>

      {submitError && (
        <div className="alert alert-error mb-6">
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="card bg-base-100 shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Basic Information</h2>
          <div className="space-y-4">
            <div className="form-control">
              <label className="label">
                <span className="label-text">Title</span>
              </label>
              <input
                {...register('title')}
                className={`input input-bordered w-full ${errors.title ? 'input-error' : ''}`}
              />
              {errors.title && (
                <span className="text-error text-sm mt-1">{errors.title.message}</span>
              )}
            </div>

            <div className="form-control">
              <label className="label">
                <span className="label-text">Description</span>
              </label>
              <textarea
                {...register('description')}
                className={`textarea textarea-bordered h-32 w-full ${errors.description ? 'textarea-error' : ''}`}
              />
              {errors.description && (
                <span className="text-error text-sm mt-1">{errors.description.message}</span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="form-control flex-1">
                <label className="label">
                  <span className="label-text">Difficulty</span>
                </label>
                <select
                  {...register('difficulty')}
                  className={`select select-bordered w-full ${errors.difficulty ? 'select-error' : ''}`}
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div className="form-control flex-1">
                <label className="label">
                  <span className="label-text">Tag</span>
                </label>
                <select
                  {...register('tags')}
                  className={`select select-bordered w-full ${errors.tags ? 'select-error' : ''}`}
                >
                  <option value="array">Array</option>
                  <option value="linkedList">Linked List</option>
                  <option value="graph">Graph</option>
                  <option value="dp">DP</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="card bg-base-100 shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Test Cases</h2>

          <div className="space-y-4 mb-6">
            <div className="flex justify-between items-center">
              <h3 className="font-medium">Visible Test Cases</h3>
              <button
                type="button"
                onClick={() => appendVisible({ input: '', output: '', explanation: '' })}
                className="btn btn-sm btn-primary"
              >
                Add Visible Case
              </button>
            </div>
            {errors.visibleTestCases?.message && (
              <span className="text-error text-sm">{errors.visibleTestCases.message}</span>
            )}

            {visibleFields.map((field, index) => (
              <div key={field.id} className="border border-base-300 p-4 rounded-lg space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Case {index + 1}</span>
                  {visibleFields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeVisible(index)}
                      className="btn btn-xs btn-error"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <input
                  {...register(`visibleTestCases.${index}.input`)}
                  placeholder="Input"
                  className="input input-bordered w-full"
                />
                {errors.visibleTestCases?.[index]?.input && (
                  <span className="text-error text-xs">
                    {errors.visibleTestCases[index].input.message}
                  </span>
                )}

                <input
                  {...register(`visibleTestCases.${index}.output`)}
                  placeholder="Output"
                  className="input input-bordered w-full"
                />
                {errors.visibleTestCases?.[index]?.output && (
                  <span className="text-error text-xs">
                    {errors.visibleTestCases[index].output.message}
                  </span>
                )}

                <textarea
                  {...register(`visibleTestCases.${index}.explanation`)}
                  placeholder="Explanation"
                  className="textarea textarea-bordered w-full"
                />
                {errors.visibleTestCases?.[index]?.explanation && (
                  <span className="text-error text-xs">
                    {errors.visibleTestCases[index].explanation.message}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-medium">Hidden Test Cases</h3>
              <button
                type="button"
                onClick={() => appendHidden({ input: '', output: '' })}
                className="btn btn-sm btn-primary"
              >
                Add Hidden Case
              </button>
            </div>
            {errors.hiddenTestCases?.message && (
              <span className="text-error text-sm">{errors.hiddenTestCases.message}</span>
            )}

            {hiddenFields.map((field, index) => (
              <div key={field.id} className="border border-base-300 p-4 rounded-lg space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Hidden Case {index + 1}</span>
                  {hiddenFields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeHidden(index)}
                      className="btn btn-xs btn-error"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <input
                  {...register(`hiddenTestCases.${index}.input`)}
                  placeholder="Input"
                  className="input input-bordered w-full"
                />
                {errors.hiddenTestCases?.[index]?.input && (
                  <span className="text-error text-xs">
                    {errors.hiddenTestCases[index].input.message}
                  </span>
                )}

                <input
                  {...register(`hiddenTestCases.${index}.output`)}
                  placeholder="Output"
                  className="input input-bordered w-full"
                />
                {errors.hiddenTestCases?.[index]?.output && (
                  <span className="text-error text-xs">
                    {errors.hiddenTestCases[index].output.message}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="card bg-base-100 shadow-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Code Templates</h2>

          <div className="space-y-6">
            {LANGUAGES.map((lang, index) => (
              <div key={lang} className="space-y-2">
                <h3 className="font-medium">{lang}</h3>

                <div className="form-control">
                  <label className="label">
                    <span className="label-text">Initial Code</span>
                  </label>
                  <textarea
                    {...register(`startCode.${index}.initialCode`)}
                    className="textarea textarea-bordered w-full font-mono bg-base-200"
                    rows={5}
                  />
                  {errors.startCode?.[index]?.initialCode && (
                    <span className="text-error text-xs mt-1">
                      {errors.startCode[index].initialCode.message}
                    </span>
                  )}
                </div>

                <div className="form-control">
                  <label className="label">
                    <span className="label-text">Reference Solution</span>
                  </label>
                  <textarea
                    {...register(`referenceSolution.${index}.completeCode`)}
                    className="textarea textarea-bordered w-full font-mono bg-base-200"
                    rows={5}
                  />
                  {errors.referenceSolution?.[index]?.completeCode && (
                    <span className="text-error text-xs mt-1">
                      {errors.referenceSolution[index].completeCode.message}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
          {submitting
            ? isEditMode
              ? 'Validating & Updating...'
              : 'Validating & Creating...'
            : isEditMode
              ? 'Update Problem'
              : 'Create Problem'}
        </button>
      </form>
    </div>
  );
}

export default AdminPanel;
