import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export interface DbSkinColors {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
  eyes: string;
}

export const accounts = pgTable('accounts', {
  id: serial('id').primaryKey(),
  username: text('username').notNull().unique(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  firebaseUid: text('firebase_uid').unique(),
  skinId: text('skin_id').notNull().default('builder'),
  skinColors: jsonb('skin_colors').$type<DbSkinColors>().notNull(),
  skinImageUrl: text('skin_image_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sessions = pgTable('sessions', {
  id: serial('id').primaryKey(),
  accountId: integer('account_id')
    .references(() => accounts.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export interface DbWorldSnapshot {
  world: Record<string, unknown>;
  furniture: Record<string, unknown>;
}

export const worlds = pgTable('worlds', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  ownerAccountId: integer('owner_account_id')
    .references(() => accounts.id, { onDelete: 'cascade' })
    .notNull(),
  ownerUsername: text('owner_username').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  isPublic: boolean('is_public').notNull().default(true),
  timeOfDay: text('time_of_day').notNull().default('day'),
  previewImage: text('preview_image').notNull().default(''),
  worldData: jsonb('world_data').$type<DbWorldSnapshot>().notNull(),
  modifiedCount: integer('modified_count').notNull().default(0),
  furnitureCount: integer('furniture_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const worldMessages = pgTable('world_messages', {
  id: serial('id').primaryKey(),
  worldId: text('world_id')
    .references(() => worlds.id, { onDelete: 'cascade' })
    .notNull(),
  senderName: text('sender_name').notNull(),
  senderSkinId: text('sender_skin_id').notNull().default('builder'),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
