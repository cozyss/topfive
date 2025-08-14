import bcryptjs from "bcryptjs";
import { db } from "~/server/db";
import { env } from "~/server/env";

async function setup() {
  // Create or update a default admin user
  const adminEmail = "admin@topfive.local";
  
  try {
    // Hash the admin password
    const passwordHash = await bcryptjs.hash(env.ADMIN_PASSWORD, 12);
    
    // Use upsert to either create or update the admin user
    const adminUser = await db.user.upsert({
      where: { email: adminEmail },
      update: {
        name: "Admin User",
        passwordHash,
      },
      create: {
        name: "Admin User",
        email: adminEmail,
        passwordHash,
      },
    });
    
    console.log(`Admin user ready with email: ${adminEmail}`);
    console.log(`Admin password: ${env.ADMIN_PASSWORD}`);
  } catch (error) {
    // If upsert fails, it might be due to existing users with null emails
    // Let's check if we have any users at all and handle accordingly
    console.log("Upsert failed, checking for existing users...");
    
    const existingUsers = await db.user.findMany();
    console.log(`Found ${existingUsers.length} existing users`);
    
    if (existingUsers.length === 0) {
      // No users exist, so we can safely create the admin user
      const passwordHash = await bcryptjs.hash(env.ADMIN_PASSWORD, 12);
      await db.user.create({
        data: {
          name: "Admin User",
          email: adminEmail,
          passwordHash,
        },
      });
      console.log(`Created admin user with email: ${adminEmail}`);
      console.log(`Admin password: ${env.ADMIN_PASSWORD}`);
    } else {
      // Users exist, let's check if any has the admin email
      const adminUser = existingUsers.find(user => user.email === adminEmail);
      if (adminUser) {
        console.log("Admin user already exists");
      } else {
        // There are users but none with admin email, this is the problematic case
        // Let's update the first user to be our admin user
        const firstUser = existingUsers[0];
        const passwordHash = await bcryptjs.hash(env.ADMIN_PASSWORD, 12);
        await db.user.update({
          where: { id: firstUser.id },
          data: {
            name: "Admin User",
            email: adminEmail,
            passwordHash,
          },
        });
        console.log(`Updated existing user (ID: ${firstUser.id}) to be admin user with email: ${adminEmail}`);
        console.log(`Admin password: ${env.ADMIN_PASSWORD}`);
      }
    }
  }
}

setup()
  .then(() => {
    console.log("setup.ts complete");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
