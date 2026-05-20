import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Reset database in correct dependency order
  await prisma.notification.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.subtask.deleteMany();
  await prisma.taskAssignee.deleteMany();
  await prisma.task.deleteMany();
  await prisma.column.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.label.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash('demo1234', 10);

  // 1. Create Users
  const alice = await prisma.user.create({
    data: {
      name: 'Alice Smith',
      email: 'alice@demo.com',
      password: hashedPassword,
      avatarUrl: 'https://ui-avatars.com/api/?name=Alice+Smith&background=7C6FFF&color=fff&size=128&bold=true'
    }
  });

  const bob = await prisma.user.create({
    data: {
      name: 'Bob Johnson',
      email: 'bob@demo.com',
      password: hashedPassword,
      avatarUrl: 'https://ui-avatars.com/api/?name=Bob+Johnson&background=2ECC71&color=fff&size=128&bold=true'
    }
  });

  const carol = await prisma.user.create({
    data: {
      name: 'Carol Williams',
      email: 'carol@demo.com',
      password: hashedPassword,
      avatarUrl: 'https://ui-avatars.com/api/?name=Carol+Williams&background=E74C3C&color=fff&size=128&bold=true'
    }
  });

  console.log('Users seeded.');

  // 2. Create Labels
  const bugLabel = await prisma.label.create({ data: { id: 'bug_e74c3c', name: 'bug', color: '#E74C3C' } });
  const featureLabel = await prisma.label.create({ data: { id: 'feature_7c6fff', name: 'feature', color: '#7C6FFF' } });
  const docsLabel = await prisma.label.create({ data: { id: 'docs_f39c12', name: 'docs', color: '#F39C12' } });
  const uiLabel = await prisma.label.create({ data: { id: 'ui_2ecc71', name: 'ui', color: '#2ECC71' } });

  // 3. Create Projects
  const project1 = await prisma.project.create({
    data: {
      name: 'Acme SaaS Platform',
      description: 'Core web portal and backend API service development.',
      color: '#7C6FFF',
      emoji: '🚀'
    }
  });

  const project2 = await prisma.project.create({
    data: {
      name: 'Mobile Client (iOS/Android)',
      description: 'React Native mobile application for dashboard monitoring.',
      color: '#E74C3C',
      emoji: '📱'
    }
  });

  console.log('Projects seeded.');

  // 4. Create Project Memberships
  // Project 1 memberships: Alice (owner), Bob (admin), Carol (member)
  await prisma.projectMember.create({ data: { projectId: project1.id, userId: alice.id, role: 'owner' } });
  await prisma.projectMember.create({ data: { projectId: project1.id, userId: bob.id, role: 'admin' } });
  await prisma.projectMember.create({ data: { projectId: project1.id, userId: carol.id, role: 'member' } });

  // Project 2 memberships: Alice (owner), Carol (admin)
  await prisma.projectMember.create({ data: { projectId: project2.id, userId: alice.id, role: 'owner' } });
  await prisma.projectMember.create({ data: { projectId: project2.id, userId: carol.id, role: 'admin' } });

  console.log('Memberships seeded.');

  // 5. Create Columns for Project 1 & 2
  const columnNames = ['Backlog', 'In Progress', 'In Review', 'Done'];
  
  const p1Cols = await Promise.all(
    columnNames.map((name, index) =>
      prisma.column.create({
        data: { name, order: index, projectId: project1.id }
      })
    )
  );

  const p2Cols = await Promise.all(
    columnNames.map((name, index) =>
      prisma.column.create({
        data: { name, order: index, projectId: project2.id }
      })
    )
  );

  console.log('Columns seeded.');

  // 6. Create 12 Tasks (6 in Project 1, 6 in Project 2)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  // Project 1 Tasks
  const t1 = await prisma.task.create({
    data: {
      title: 'Setup PostgreSQL migrations and db schemas',
      description: 'Initialize Prisma models matching the user specification and run baseline migrations.',
      priority: 'high',
      dueDate: tomorrow,
      order: 0,
      columnId: p1Cols[1].id, // In Progress
      labels: { connect: [{ id: bugLabel.id }] }
    }
  });

  const t2 = await prisma.task.create({
    data: {
      title: 'Design API routing system',
      description: 'Implement Express routers for Auth, Projects, Tasks, Sockets, and Dashboard.',
      priority: 'medium',
      dueDate: nextWeek,
      order: 0,
      columnId: p1Cols[0].id, // Backlog
      labels: { connect: [{ id: featureLabel.id }] }
    }
  });

  const t3 = await prisma.task.create({
    data: {
      title: 'Socket.io state synchronization',
      description: 'Implement project rooms and live presence trackers so changes sync in real-time.',
      priority: 'critical',
      dueDate: tomorrow,
      order: 1,
      columnId: p1Cols[1].id, // In Progress
      labels: { connect: [{ id: featureLabel.id }, { id: uiLabel.id }] }
    }
  });

  const t4 = await prisma.task.create({
    data: {
      title: 'Brutalist dark-mode theme CSS variables',
      description: 'Define HSL variables matching Notion & Linear dark mode with custom fonts Syne and DM Mono.',
      priority: 'low',
      dueDate: yesterday, // Overdue
      order: 0,
      columnId: p1Cols[2].id, // In Review
      labels: { connect: [{ id: uiLabel.id }] }
    }
  });

  const t5 = await prisma.task.create({
    data: {
      title: 'Write project seed and test suites',
      description: 'Populate the local instance with Alice, Bob, and Carol along with baseline comments/tasks.',
      priority: 'medium',
      dueDate: nextWeek,
      order: 0,
      columnId: p1Cols[3].id, // Done
      labels: { connect: [{ id: docsLabel.id }] }
    }
  });

  const t6 = await prisma.task.create({
    data: {
      title: 'Implement refresh-token cookie rotation',
      description: 'Setup JWT middleware for cookies with httpOnly, secure, and lax configurations.',
      priority: 'critical',
      dueDate: tomorrow,
      order: 1,
      columnId: p1Cols[0].id, // Backlog
      labels: { connect: [{ id: bugLabel.id }] }
    }
  });

  // Project 2 Tasks
  const t7 = await prisma.task.create({
    data: {
      title: 'Integrate Tailwind typography packages',
      description: 'Design mobile responsive layout frameworks with custom font sizing.',
      priority: 'medium',
      dueDate: nextWeek,
      order: 0,
      columnId: p2Cols[0].id, // Backlog
      labels: { connect: [{ id: uiLabel.id }] }
    }
  });

  const t8 = await prisma.task.create({
    data: {
      title: 'Implement OAuth logic',
      description: 'Setup basic registration/login flows for native mobile views.',
      priority: 'high',
      dueDate: tomorrow,
      order: 0,
      columnId: p2Cols[1].id, // In Progress
      labels: { connect: [{ id: featureLabel.id }] }
    }
  });

  const t9 = await prisma.task.create({
    data: {
      title: 'Test local WebSockets on Android emulator',
      description: 'Ensure device connectivity resolves back to localhost:5000 sockets.',
      priority: 'high',
      dueDate: yesterday, // Overdue
      order: 0,
      columnId: p2Cols[2].id, // In Review
      labels: { connect: [{ id: bugLabel.id }] }
    }
  });

  const t10 = await prisma.task.create({
    data: {
      title: 'Write app store deployment checklists',
      description: 'Compile production building guide and setup provisioning profiles.',
      priority: 'low',
      dueDate: nextWeek,
      order: 0,
      columnId: p2Cols[3].id // Done
    }
  });

  const t11 = await prisma.task.create({
    data: {
      title: 'Create push notification triggers',
      description: 'Setup APNs and FCM handlers within the notification table triggers.',
      priority: 'medium',
      dueDate: nextWeek,
      order: 1,
      columnId: p2Cols[0].id // Backlog
    }
  });

  const t12 = await prisma.task.create({
    data: {
      title: 'Connect client state to Zustand',
      description: 'Manage current workspace, active users, and authentication stores.',
      priority: 'critical',
      dueDate: tomorrow,
      order: 1,
      columnId: p2Cols[1].id, // In Progress
      labels: { connect: [{ id: uiLabel.id }] }
    }
  });

  console.log('Tasks seeded.');

  // 7. Create Task Assignees
  // t1: Alice, Bob
  await prisma.taskAssignee.create({ data: { taskId: t1.id, userId: alice.id } });
  await prisma.taskAssignee.create({ data: { taskId: t1.id, userId: bob.id } });

  // t3: Alice, Carol
  await prisma.taskAssignee.create({ data: { taskId: t3.id, userId: alice.id } });
  await prisma.taskAssignee.create({ data: { taskId: t3.id, userId: carol.id } });

  // t4: Bob
  await prisma.taskAssignee.create({ data: { taskId: t4.id, userId: bob.id } });

  // t8: Carol
  await prisma.taskAssignee.create({ data: { taskId: t8.id, userId: carol.id } });

  // t9: Alice, Carol
  await prisma.taskAssignee.create({ data: { taskId: t9.id, userId: alice.id } });
  await prisma.taskAssignee.create({ data: { taskId: t9.id, userId: carol.id } });

  // t12: Alice
  await prisma.taskAssignee.create({ data: { taskId: t12.id, userId: alice.id } });

  console.log('Task assignees seeded.');

  // 8. Create Subtasks (Checklists)
  await prisma.subtask.create({ data: { title: 'Initialize Prisma schema', done: true, taskId: t1.id } });
  await prisma.subtask.create({ data: { title: 'Configure postgres credentials', done: true, taskId: t1.id } });
  await prisma.subtask.create({ data: { title: 'Run database migration CLI', done: false, taskId: t1.id } });
  await prisma.subtask.create({ data: { title: 'Import Syne font in Tailwind config', done: true, taskId: t4.id } });
  await prisma.subtask.create({ data: { title: 'Import DM Mono font', done: false, taskId: t4.id } });
  await prisma.subtask.create({ data: { title: 'Build android apk target', done: true, taskId: t10.id } });

  // 9. Create 5 Comments across tasks (Realistic threaded comments and emoji reactions)
  const comment1 = await prisma.comment.create({
    data: {
      body: 'I have finished writing the Prisma schemas. @Bob please review the cascading delete constraints.',
      taskId: t1.id,
      authorId: alice.id,
      reactions: JSON.stringify({ '👍': [bob.id] })
    }
  });

  const comment2 = await prisma.comment.create({
    data: {
      body: 'Will review shortly. Schema looks extremely clean.',
      taskId: t1.id,
      authorId: bob.id,
      reactions: JSON.stringify({ '🔥': [alice.id, carol.id] })
    }
  });

  await prisma.comment.create({
    data: {
      body: 'Let me know if we need helper functions for reordering cards.',
      taskId: t3.id,
      authorId: carol.id
    }
  });

  await prisma.comment.create({
    data: {
      body: 'Yes, siblingTaskIds should map directly to indices.',
      taskId: t3.id,
      authorId: alice.id
    }
  });

  await prisma.comment.create({
    data: {
      body: '@Carol I noticed socket connections are dropping on Android simulator. Can we check local proxy rules?',
      taskId: t9.id,
      authorId: alice.id,
      reactions: JSON.stringify({ '✅': [carol.id] })
    }
  });

  console.log('Comments seeded.');

  // 10. Create 10 Notifications
  // Notifications for Bob
  await prisma.notification.create({
    data: {
      userId: bob.id,
      type: 'assigned',
      message: 'Alice Smith assigned you to the task "Setup PostgreSQL migrations and db schemas"',
      link: `/projects/${project1.id}?task=${t1.id}`,
      read: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: bob.id,
      type: 'mentioned',
      message: 'Alice Smith mentioned you in a comment on task "Setup PostgreSQL migrations and db schemas"',
      link: `/projects/${project1.id}?task=${t1.id}`,
      read: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: bob.id,
      type: 'due_soon',
      message: 'Task "Brutalist dark-mode theme CSS variables" is overdue!',
      link: `/projects/${project1.id}?task=${t4.id}`,
      read: true
    }
  });

  // Notifications for Carol
  await prisma.notification.create({
    data: {
      userId: carol.id,
      type: 'assigned',
      message: 'Alice Smith assigned you to the task "Socket.io state synchronization"',
      link: `/projects/${project1.id}?task=${t3.id}`,
      read: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: carol.id,
      type: 'mentioned',
      message: 'Alice Smith mentioned you in a comment on task "Test local WebSockets on Android emulator"',
      link: `/projects/${project2.id}?task=${t9.id}`,
      read: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: carol.id,
      type: 'commented',
      message: 'Alice Smith commented on task "Socket.io state synchronization" (assigned to you)',
      link: `/projects/${project1.id}?task=${t3.id}`,
      read: true
    }
  });

  // Notifications for Alice
  await prisma.notification.create({
    data: {
      userId: alice.id,
      type: 'commented',
      message: 'Bob Johnson commented on task "Setup PostgreSQL migrations and db schemas" (assigned to you)',
      link: `/projects/${project1.id}?task=${t1.id}`,
      read: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: alice.id,
      type: 'due_soon',
      message: 'Task "Setup PostgreSQL migrations and db schemas" is due in 24 hours!',
      link: `/projects/${project1.id}?task=${t1.id}`,
      read: false
    }
  });

  await prisma.notification.create({
    data: {
      userId: alice.id,
      type: 'due_soon',
      message: 'Task "Test local WebSockets on Android emulator" is overdue!',
      link: `/projects/${project2.id}?task=${t9.id}`,
      read: true
    }
  });

  await prisma.notification.create({
    data: {
      userId: alice.id,
      type: 'moved',
      message: 'Carol Williams moved task "Brutalist dark-mode theme CSS variables" to In Review',
      link: `/projects/${project1.id}?task=${t4.id}`,
      read: false
    }
  });

  console.log('Notifications seeded.');

  // 11. Create Activities (baseline activities feed)
  await prisma.activity.create({
    data: {
      action: 'create_project',
      meta: JSON.stringify({ projectName: 'Acme SaaS Platform' }),
      actorId: alice.id,
      projectId: project1.id
    }
  });

  await prisma.activity.create({
    data: {
      action: 'invite_user',
      meta: JSON.stringify({ inviteeName: 'Bob Johnson' }),
      actorId: alice.id,
      projectId: project1.id
    }
  });

  await prisma.activity.create({
    data: {
      action: 'create_task',
      meta: JSON.stringify({ taskTitle: 'Setup PostgreSQL migrations and db schemas' }),
      actorId: alice.id,
      taskId: t1.id,
      projectId: project1.id
    }
  });

  await prisma.activity.create({
    data: {
      action: 'assigned_user',
      meta: JSON.stringify({ assigneeName: 'Bob Johnson', taskTitle: 'Setup PostgreSQL migrations and db schemas' }),
      actorId: alice.id,
      taskId: t1.id,
      projectId: project1.id
    }
  });

  await prisma.activity.create({
    data: {
      action: 'added_comment',
      meta: JSON.stringify({ taskTitle: 'Setup PostgreSQL migrations and db schemas' }),
      actorId: alice.id,
      taskId: t1.id,
      projectId: project1.id
    }
  });

  console.log('Activities seeded.');
  console.log('Database seeding complete successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
