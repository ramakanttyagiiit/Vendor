import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const appSettingsTable = pgTable("app_settings", {
  id: serial("id").primaryKey(),
  appName: text("app_name").notNull().default("VendoraFlow"),
  logoUrl: text("logo_url"),
  faviconUrl: text("favicon_url"),
  primaryColor: text("primary_color").notNull().default("#6366f1"),
  secondaryColor: text("secondary_color").notNull().default("#8b5cf6"),
  accentColor: text("accent_color").notNull().default("#06b6d4"),
  theme: text("theme").notNull().default("light"),
  supportEmail: text("support_email"),
  maxFileUploadMb: integer("max_file_upload_mb").notNull().default(10),
  sessionTimeoutMinutes: integer("session_timeout_minutes").notNull().default(60),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export type AppSettings = typeof appSettingsTable.$inferSelect;

export const slaConfigsTable = pgTable("sla_configs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  configType: text("config_type").notNull().default("global"),
  vendorResponseDays: integer("vendor_response_days").notNull().default(7),
  opsReviewDays: integer("ops_review_days").notNull().default(3),
  legalReviewDays: integer("legal_review_days").notNull().default(5),
  subtaskDays: integer("subtask_days").notNull().default(3),
  reminderAt50Percent: boolean("reminder_at_50_percent").notNull().default(true),
  reminderAt80Percent: boolean("reminder_at_80_percent").notNull().default(true),
  escalateOnBreach: boolean("escalate_on_breach").notNull().default(true),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSlaConfigSchema = createInsertSchema(slaConfigsTable).omit({ id: true, createdAt: true });
export type InsertSlaConfig = z.infer<typeof insertSlaConfigSchema>;
export type SlaConfig = typeof slaConfigsTable.$inferSelect;
