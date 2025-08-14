import { Check, X, Star } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTRPC } from "~/trpc/react";

type Task = {
  id: number;
  description: string;
  isCompleted: boolean;
  aiImportanceScore: number | null;
  isInTopFive: boolean;
  topFivePosition: number | null;
  createdAt: Date;
  taskTags: Array<{
    tag: {
      id: number;
      name: string;
    };
  }>;
};

interface TaskCardProps {
  task: Task;
  authToken: string;
  showImportanceScore?: boolean;
  onTaskUpdated?: () => void;
  onTagClick?: (tagName: string) => void;
}

export function TaskCard({ 
  task, 
  authToken, 
  showImportanceScore = false,
  onTaskUpdated,
  onTagClick 
}: TaskCardProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const toggleCompletionMutation = useMutation(
    trpc.toggleTaskCompletion.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.getUserTasks.queryKey({ authToken })
        });
        queryClient.invalidateQueries({
          queryKey: trpc.getTopFiveTasks.queryKey({ authToken })
        });
        onTaskUpdated?.();
        toast.success(
          task.isCompleted ? "Task marked as incomplete" : "Task completed!"
        );
      },
      onError: () => {
        toast.error("Failed to update task");
      },
    })
  );

  const deleteTaskMutation = useMutation(
    trpc.deleteTask.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.getUserTasks.queryKey({ authToken })
        });
        queryClient.invalidateQueries({
          queryKey: trpc.getTopFiveTasks.queryKey({ authToken })
        });
        onTaskUpdated?.();
        toast.success("Task deleted");
      },
      onError: () => {
        toast.error("Failed to delete task");
      },
    })
  );

  const handleToggleCompletion = () => {
    toggleCompletionMutation.mutate({
      taskId: task.id,
      authToken,
    });
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this task?")) {
      deleteTaskMutation.mutate({
        taskId: task.id,
        authToken,
      });
    }
  };

  const importanceColor = task.aiImportanceScore 
    ? task.aiImportanceScore > 0.7 
      ? "text-red-600" 
      : task.aiImportanceScore > 0.4 
        ? "text-yellow-600" 
        : "text-green-600"
    : "text-gray-400";

  return (
    <div className={`p-4 bg-white rounded-lg shadow-sm border-l-4 ${
      task.isInTopFive 
        ? "border-l-green-500 bg-green-50" 
        : "border-l-gray-200"
    } ${task.isCompleted ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2">
            {task.isInTopFive && (
              <div className="flex items-center gap-1 text-green-600">
                <Star size={16} fill="currentColor" />
                <span className="text-sm font-medium">
                  Top {task.topFivePosition}
                </span>
              </div>
            )}
            {showImportanceScore && task.aiImportanceScore && (
              <div className={`text-sm font-medium ${importanceColor}`}>
                {Math.round(task.aiImportanceScore * 100)}% important
              </div>
            )}
          </div>
          
          <p className={`text-gray-900 ${task.isCompleted ? "line-through" : ""}`}>
            {task.description}
          </p>
          
          {/* Tags and date in the same row */}
          <div className="flex items-center justify-between mt-2">
            <div className="flex flex-wrap gap-1">
              {task.taskTags.map(({ tag }) => (
                <button
                  key={tag.id}
                  onClick={() => onTagClick?.(tag.name)}
                  className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-full hover:bg-gray-200 transition-colors cursor-pointer"
                >
                  {tag.name}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500">
              {new Date(task.createdAt).toLocaleDateString()}
            </p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <button
            onClick={handleToggleCompletion}
            disabled={toggleCompletionMutation.isPending}
            className={`p-2 rounded-lg transition-colors ${
              task.isCompleted
                ? "bg-gray-100 text-gray-600 hover:bg-gray-200"
                : "bg-green-100 text-green-600 hover:bg-green-200"
            }`}
            title={task.isCompleted ? "Mark as incomplete" : "Mark as complete"}
          >
            <Check size={16} />
          </button>
          
          <button
            onClick={handleDelete}
            disabled={deleteTaskMutation.isPending}
            className="p-2 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors"
            title="Delete task"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
