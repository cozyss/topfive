import { z } from "zod";
import { generateObject } from "ai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { baseProcedure } from "~/server/trpc/main";
import { db } from "~/server/db";
import { env } from "~/server/env";
import { verifyAuthToken } from "~/server/trpc/procedures/auth";

const openrouter = createOpenRouter({
  apiKey: env.OPENROUTER_API_KEY,
});

const model = openrouter("openai/gpt-4o");

async function updateTopFiveTasks(userId: number) {
  // Get all incomplete tasks
  const allTasks = await db.task.findMany({
    where: {
      userId,
      isCompleted: false,
    },
    include: {
      taskTags: {
        include: {
          tag: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (allTasks.length <= 5) {
    // If 5 or fewer tasks, all should be in top 5
    await db.task.updateMany({
      where: { userId, isCompleted: false },
      data: { isInTopFive: true },
    });

    // Update positions
    for (let i = 0; i < allTasks.length; i++) {
      await db.task.update({
        where: { id: allTasks[i].id },
        data: { topFivePosition: i + 1 },
      });
    }
  } else {
    // Use AI to select top 5
    const aiSelection = await generateObject({
      model,
      schema: z.object({
        topFiveTaskIds: z.array(z.number()).length(5),
        reasoning: z.string(),
      }),
      prompt: `
        Select the 5 most important tasks from this list. Consider:
        - AI importance scores
        - Urgency and deadlines
        - Impact and consequences
        - Balance across different areas/tags

        Tasks:
        ${allTasks.map(task => `
          ID: ${task.id}
          Description: ${task.description}
          AI Score: ${task.aiImportanceScore}
          Tags: ${task.taskTags.map(tt => tt.tag.name).join(', ')}
          Created: ${task.createdAt.toISOString()}
        `).join('\n')}

        Return the 5 task IDs in order of importance (most important first).
      `,
    });

    // Update all tasks to not be in top 5
    await db.task.updateMany({
      where: { userId },
      data: { isInTopFive: false, topFivePosition: null },
    });

    // Set the selected top 5
    for (let i = 0; i < aiSelection.object.topFiveTaskIds.length; i++) {
      await db.task.update({
        where: { id: aiSelection.object.topFiveTaskIds[i] },
        data: {
          isInTopFive: true,
          topFivePosition: i + 1,
        },
      });
    }
  }
}

export const createTask = baseProcedure
  .input(
    z.object({
      description: z.string().min(1),
      authToken: z.string(),
    })
  )
  .mutation(async ({ input }) => {
    const { description, authToken } = input;
    const { userId } = await verifyAuthToken(authToken);

    // Get existing tasks and tags for context
    const existingTasks = await db.task.findMany({
      where: { userId },
      include: {
        taskTags: {
          include: {
            tag: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20, // Get recent tasks for context
    });

    const existingTags = await db.tag.findMany();

    // Generate AI analysis for the new task
    const aiAnalysis = await generateObject({
      model,
      schema: z.object({
        suggestedTags: z.array(z.string()).max(3),
        importanceScore: z.number().min(0).max(1),
        reasoning: z.string(),
      }),
      prompt: `
        Analyze this new task: "${description}"
        
        Context - User's recent tasks:
        ${existingTasks.map(task => `- ${task.description} (tags: ${task.taskTags.map(tt => tt.tag.name).join(', ')})`).join('\n')}
        
        Existing tags in the system: ${existingTags.map(tag => tag.name).join(', ')}
        
        Please:
        1. Suggest 1-3 relevant tags (prefer existing tags, but create new ones if needed)
        2. Score the importance (0-1) based on urgency, impact, and user patterns
        3. Provide brief reasoning
      `,
    });

    // Create the task
    const newTask = await db.task.create({
      data: {
        description,
        userId,
        aiImportanceScore: aiAnalysis.object.importanceScore,
      },
    });

    // Handle tags
    for (const tagName of aiAnalysis.object.suggestedTags) {
      // Find or create tag
      let tag = await db.tag.findUnique({
        where: { name: tagName },
      });

      if (!tag) {
        tag = await db.tag.create({
          data: { name: tagName },
        });
      }

      // Link tag to task
      await db.taskTag.create({
        data: {
          taskId: newTask.id,
          tagId: tag.id,
        },
      });
    }

    // Re-evaluate top 5 tasks
    await updateTopFiveTasks(userId);

    return {
      task: newTask,
      aiAnalysis: aiAnalysis.object,
    };
  });

export const getUserTasks = baseProcedure
  .input(
    z.object({
      authToken: z.string(),
    })
  )
  .query(async ({ input }) => {
    const { userId } = await verifyAuthToken(input.authToken);
    return await db.task.findMany({
      where: { userId },
      include: {
        taskTags: {
          include: {
            tag: true,
          },
        },
      },
      orderBy: [
        { isInTopFive: "desc" },
        { topFivePosition: "asc" },
        { aiImportanceScore: "desc" },
        { createdAt: "desc" },
      ],
    });
  });

export const getTopFiveTasks = baseProcedure
  .input(
    z.object({
      authToken: z.string(),
    })
  )
  .query(async ({ input }) => {
    const { userId } = await verifyAuthToken(input.authToken);
    return await db.task.findMany({
      where: {
        userId,
        isInTopFive: true,
        isCompleted: false,
      },
      include: {
        taskTags: {
          include: {
            tag: true,
          },
        },
      },
      orderBy: { topFivePosition: "asc" },
    });
  });

export const toggleTaskCompletion = baseProcedure
  .input(
    z.object({
      taskId: z.number(),
      authToken: z.string(),
    })
  )
  .mutation(async ({ input }) => {
    const { userId } = await verifyAuthToken(input.authToken);
    const task = await db.task.findFirst({
      where: { id: input.taskId, userId },
    });

    if (!task) {
      throw new Error("Task not found");
    }

    const updatedTask = await db.task.update({
      where: { id: input.taskId },
      data: { isCompleted: !task.isCompleted },
    });

    // If task was in top 5 and is now completed, re-evaluate top 5
    if (task.isInTopFive && updatedTask.isCompleted) {
      await updateTopFiveTasks(userId);
    }

    return updatedTask;
  });

export const setTopFiveTasks = baseProcedure
  .input(
    z.object({
      authToken: z.string(),
      taskIds: z.array(z.number()).max(5),
    })
  )
  .mutation(async ({ input }) => {
    const { authToken, taskIds } = input;
    const { userId } = await verifyAuthToken(authToken);

    // Verify all tasks belong to the user
    const tasks = await db.task.findMany({
      where: {
        id: { in: taskIds },
        userId,
        isCompleted: false,
      },
    });

    if (tasks.length !== taskIds.length) {
      throw new Error("Some tasks not found or don't belong to user");
    }

    // Clear all top 5 selections for this user
    await db.task.updateMany({
      where: { userId },
      data: { isInTopFive: false, topFivePosition: null },
    });

    // Set new top 5
    for (let i = 0; i < taskIds.length; i++) {
      await db.task.update({
        where: { id: taskIds[i] },
        data: {
          isInTopFive: true,
          topFivePosition: i + 1,
        },
      });
    }

    return { success: true };
  });

export const deleteTask = baseProcedure
  .input(
    z.object({
      taskId: z.number(),
      authToken: z.string(),
    })
  )
  .mutation(async ({ input }) => {
    const { userId } = await verifyAuthToken(input.authToken);
    const task = await db.task.findFirst({
      where: { id: input.taskId, userId },
    });

    if (!task) {
      throw new Error("Task not found");
    }

    await db.task.delete({
      where: { id: input.taskId },
    });

    // If task was in top 5, re-evaluate
    if (task.isInTopFive) {
      await updateTopFiveTasks(userId);
    }

    return { success: true };
  });

export const getAllTags = baseProcedure.query(async () => {
  return await db.tag.findMany({
    include: {
      _count: {
        select: { taskTags: true },
      },
    },
    orderBy: { name: "asc" },
  });
});

export const deleteTag = baseProcedure
  .input(
    z.object({
      tagId: z.number(),
    })
  )
  .mutation(async ({ input }) => {
    // This will cascade delete all TaskTag relationships
    await db.tag.delete({
      where: { id: input.tagId },
    });

    return { success: true };
  });
