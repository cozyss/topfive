import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { useTRPC } from "~/trpc/react";

const taskSchema = z.object({
  description: z.string().min(1, "Task description is required"),
});

type TaskFormData = z.infer<typeof taskSchema>;

interface TaskInputProps {
  authToken: string;
  onTaskAdded?: () => void;
}

export function TaskInput({ authToken, onTaskAdded }: TaskInputProps) {
  const trpc = useTRPC();
  const createTaskMutation = useMutation(
    trpc.createTask.mutationOptions({
      onSuccess: () => {
        onTaskAdded?.();
      },
    })
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormData>({
    resolver: zodResolver(taskSchema),
  });

  const onSubmit = async (data: TaskFormData) => {
    try {
      const result = await toast.promise(
        createTaskMutation.mutateAsync({
          description: data.description,
          authToken,
        }),
        {
          loading: "Adding task...",
          success: "Task added successfully!",
          error: "Failed to add task",
        }
      );

      reset();
    } catch (error) {
      console.error("Error creating task:", error);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="flex gap-2">
        <div className="flex-1">
          <input
            {...register("description")}
            type="text"
            placeholder="What do you need to do?"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
            disabled={isSubmitting}
          />
          {errors.description && (
            <p className="mt-1 text-sm text-red-600">
              {errors.description.message}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 focus:ring-2 focus:ring-green-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          <Plus size={20} />
          Add Task
        </button>
      </div>
    </form>
  );
}
