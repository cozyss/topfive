import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Crown, Settings } from "lucide-react";
import toast from "react-hot-toast";
import { useTRPC } from "~/trpc/react";
import { TaskCard } from "./TaskCard";

interface TopFivePanelProps {
  authToken: string;
  onTagClick?: (tagName: string) => void;
}

export function TopFivePanel({ authToken, onTagClick }: TopFivePanelProps) {
  const [showManualSelection, setShowManualSelection] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<number[]>([]);
  
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const topFiveQuery = useQuery(
    trpc.getTopFiveTasks.queryOptions({ authToken })
  );

  const allTasksQuery = useQuery(
    trpc.getUserTasks.queryOptions({ authToken })
  );

  const setTopFiveMutation = useMutation(
    trpc.setTopFiveTasks.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.getUserTasks.queryKey({ authToken })
        });
        queryClient.invalidateQueries({
          queryKey: trpc.getTopFiveTasks.queryKey({ authToken })
        });
        setShowManualSelection(false);
        setSelectedTaskIds([]);
        toast.success("Top 5 tasks updated!");
      },
      onError: () => {
        toast.error("Failed to update top 5 tasks");
      },
    })
  );

  const handleTaskToggle = (taskId: number) => {
    setSelectedTaskIds(prev => {
      if (prev.includes(taskId)) {
        return prev.filter(id => id !== taskId);
      } else if (prev.length < 5) {
        return [...prev, taskId];
      }
      return prev;
    });
  };

  const handleSaveManualSelection = () => {
    setTopFiveMutation.mutate({
      authToken,
      taskIds: selectedTaskIds,
    });
  };

  const handleTaskUpdated = () => {
    queryClient.invalidateQueries({
      queryKey: trpc.getUserTasks.queryKey({ authToken })
    });
    queryClient.invalidateQueries({
      queryKey: trpc.getTopFiveTasks.queryKey({ authToken })
    });
  };

  const availableTasks = allTasksQuery.data?.filter(
    task => !task.isCompleted
  ) || [];

  if (topFiveQuery.isLoading) {
    return (
      <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-6 rounded-xl">
        <div className="flex items-center gap-2 mb-4">
          <Crown size={24} />
          <h2 className="text-2xl font-bold">Your Top 5 Tasks</h2>
        </div>
        <p>Loading your most important tasks...</p>
      </div>
    );
  }

  const topTasks = topFiveQuery.data || [];

  return (
    <div className="bg-gradient-to-r from-green-500 to-green-600 text-white p-6 rounded-xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Crown size={24} />
          <h2 className="text-2xl font-bold">Your Top 5 Tasks</h2>
        </div>
        <button
          onClick={() => {
            setShowManualSelection(!showManualSelection);
            if (!showManualSelection) {
              setSelectedTaskIds(topTasks.map(task => task.id));
            }
          }}
          className="flex items-center gap-2 px-4 py-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors"
        >
          <Settings size={16} />
          {showManualSelection ? "Cancel" : "Customize"}
        </button>
      </div>

      {topTasks.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-lg mb-2">No tasks yet!</p>
          <p className="text-green-100">Add some tasks below to get started.</p>
        </div>
      ) : showManualSelection ? (
        <div className="space-y-4">
          <div className="bg-white/10 p-4 rounded-lg">
            <h3 className="font-semibold mb-3">
              Select up to 5 tasks ({selectedTaskIds.length}/5)
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {availableTasks.map(task => (
                <label
                  key={task.id}
                  className="flex items-center gap-3 p-2 rounded cursor-pointer hover:bg-white/5"
                >
                  <input
                    type="checkbox"
                    checked={selectedTaskIds.includes(task.id)}
                    onChange={() => handleTaskToggle(task.id)}
                    disabled={
                      !selectedTaskIds.includes(task.id) && 
                      selectedTaskIds.length >= 5
                    }
                    className="rounded"
                  />
                  <span className="flex-1">{task.description}</span>
                  {task.aiImportanceScore && (
                    <span className="text-sm text-green-200">
                      {Math.round(task.aiImportanceScore * 100)}%
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={handleSaveManualSelection}
              disabled={selectedTaskIds.length === 0 || setTopFiveMutation.isPending}
              className="px-4 py-2 bg-white text-green-600 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              Save Selection
            </button>
            <button
              onClick={() => {
                setShowManualSelection(false);
                setSelectedTaskIds([]);
              }}
              className="px-4 py-2 bg-white/20 rounded-lg hover:bg-white/30"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {topTasks.map(task => (
            <div key={task.id} className="bg-white/10 rounded-lg p-1">
              <TaskCard
                task={task}
                authToken={authToken}
                showImportanceScore={false}
                onTaskUpdated={handleTaskUpdated}
                onTagClick={onTagClick}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
