import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tag, Trash2, CheckCircle, Circle } from "lucide-react";
import toast from "react-hot-toast";
import { useTRPC } from "~/trpc/react";
import { useAuthStore } from "~/stores/auth";
import { TopFivePanel } from "~/components/TopFivePanel";
import { TaskInput } from "~/components/TaskInput";
import { TaskCard } from "~/components/TaskCard";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { authToken, user, isAuthenticated } = useAuthStore();
  const [showCompleted, setShowCompleted] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Ensure we have authentication
  if (!isAuthenticated || !authToken || !user) {
    return <div>Please log in to continue</div>;
  }

  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const allTasksQuery = useQuery(
    trpc.getUserTasks.queryOptions({ authToken })
  );

  const tagsQuery = useQuery(
    trpc.getAllTags.queryOptions()
  );

  const deleteTagMutation = useMutation(
    trpc.deleteTag.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.getAllTags.queryKey()
        });
        queryClient.invalidateQueries({
          queryKey: trpc.getUserTasks.queryKey({ authToken })
        });
        queryClient.invalidateQueries({
          queryKey: trpc.getTopFiveTasks.queryKey({ authToken })
        });
        toast.success("Tag deleted successfully");
        // Clear the selected tag filter if it was the deleted tag
        setSelectedTag(null);
      },
      onError: () => {
        toast.error("Failed to delete tag");
      },
    })
  );

  const tasks = allTasksQuery.data || [];
  const tags = tagsQuery.data || [];

  // Filter tasks based on completion status and selected tag
  const filteredTasks = tasks.filter(task => {
    const matchesCompletion = showCompleted ? task.isCompleted : !task.isCompleted;
    const matchesTag = selectedTag 
      ? task.taskTags.some(tt => tt.tag.name === selectedTag)
      : true;
    return matchesCompletion && matchesTag;
  });

  // Separate top 5 from other tasks
  const topFiveTasks = filteredTasks.filter(task => task.isInTopFive);
  const otherTasks = filteredTasks.filter(task => !task.isInTopFive);

  const handleRefresh = () => {
    allTasksQuery.refetch();
    tagsQuery.refetch();
  };

  const handleDeleteTag = (tagId: number, tagName: string) => {
    if (confirm(`Delete tag "${tagName}"? This will remove it from all tasks.`)) {
      deleteTagMutation.mutate({ tagId });
    }
  };

  const handleTagClick = (tagName: string) => {
    setSelectedTag(tagName);
  };

  if (allTasksQuery.isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading TopFive...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">TopFive</h1>
              <p className="text-gray-600 mt-1">
                Welcome back, {user.name}! AI-powered task prioritization to help you focus on what matters most
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-500">
                {tasks.filter(t => !t.isCompleted).length} active tasks
              </p>
              <p className="text-sm text-gray-500">
                {tasks.filter(t => t.isCompleted).length} completed
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
        {/* Top Five Panel */}
        <TopFivePanel authToken={authToken} onTagClick={handleTagClick} />

        {/* Add New Task */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Add New Task
          </h3>
          <TaskInput authToken={authToken} onTaskAdded={handleRefresh} />
        </div>

        {/* Filters and Controls */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowCompleted(!showCompleted)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                  showCompleted
                    ? "bg-green-100 text-green-700"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {showCompleted ? <CheckCircle size={16} /> : <Circle size={16} />}
                {showCompleted ? "Completed Tasks" : "Active Tasks"}
              </button>
            </div>

            {/* Tag Filter Display */}
            <div className="flex items-center gap-2">
              <Tag size={16} className="text-gray-500" />
              {selectedTag ? (
                <div className="flex items-center gap-2">
                  <span className="px-3 py-2 bg-green-100 text-green-700 rounded-lg text-sm">
                    Filtered by: {selectedTag}
                  </span>
                  <button
                    onClick={() => setSelectedTag(null)}
                    className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
                  >
                    Clear filter
                  </button>
                </div>
              ) : (
                <span className="text-sm text-gray-500">
                  Click any tag to filter tasks
                </span>
              )}
            </div>
          </div>

          {/* Task List */}
          <div className="space-y-4">
            {filteredTasks.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-2">
                  {showCompleted ? <CheckCircle size={48} /> : <Circle size={48} />}
                </div>
                <p className="text-gray-500 text-lg">
                  {showCompleted 
                    ? "No completed tasks yet" 
                    : "No active tasks found"}
                </p>
                <p className="text-gray-400 text-sm">
                  {selectedTag 
                    ? `Try removing the "${selectedTag}" tag filter`
                    : showCompleted 
                      ? "Complete some tasks to see them here"
                      : "Add a task above to get started"}
                </p>
              </div>
            ) : (
              <>
                {/* Show top 5 tasks first if viewing active tasks */}
                {!showCompleted && topFiveTasks.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-green-600 mb-3 flex items-center gap-2">
                      <CheckCircle size={16} />
                      Priority Tasks (Top 5)
                    </h4>
                    <div className="space-y-3">
                      {topFiveTasks.map(task => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          authToken={authToken}
                          showImportanceScore={true}
                          onTaskUpdated={handleRefresh}
                          onTagClick={handleTagClick}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Other tasks */}
                {otherTasks.length > 0 && (
                  <div className={topFiveTasks.length > 0 ? "mt-8" : ""}>
                    {!showCompleted && topFiveTasks.length > 0 && (
                      <h4 className="text-sm font-medium text-gray-600 mb-3 flex items-center gap-2">
                        <Circle size={16} />
                        Other Tasks
                      </h4>
                    )}
                    <div className="space-y-3">
                      {otherTasks.map(task => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          authToken={authToken}
                          showImportanceScore={!showCompleted}
                          onTaskUpdated={handleRefresh}
                          onTagClick={handleTagClick}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Tags Management */}
        {tags.length > 0 && (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Manage Tags
            </h3>
            <div className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <div
                  key={tag.id}
                  className="flex items-center gap-2 px-3 py-2 bg-gray-100 rounded-lg"
                >
                  <span className="text-sm text-gray-700">
                    {tag.name} ({tag._count.taskTags})
                  </span>
                  <button
                    onClick={() => handleDeleteTag(tag.id, tag.name)}
                    disabled={deleteTagMutation.isPending}
                    className="text-red-500 hover:text-red-700 p-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Delete tag"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
