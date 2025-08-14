import {
  createCallerFactory,
  createTRPCRouter,
} from "~/server/trpc/main";
import {
  createTask,
  getUserTasks,
  getTopFiveTasks,
  toggleTaskCompletion,
  setTopFiveTasks,
  deleteTask,
  getAllTags,
  deleteTag,
} from "~/server/trpc/procedures/tasks";
import {
  register,
  login,
  getCurrentUser,
} from "~/server/trpc/procedures/auth";

export const appRouter = createTRPCRouter({
  // Auth procedures
  register,
  login,
  getCurrentUser,
  // Task procedures
  createTask,
  getUserTasks,
  getTopFiveTasks,
  toggleTaskCompletion,
  setTopFiveTasks,
  deleteTask,
  getAllTags,
  deleteTag,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
