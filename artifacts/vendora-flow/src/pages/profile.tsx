import { useState, useEffect, useRef } from "react";
import { Layout, PageHeader } from "@/components/layout";
import {
  User, Mail, Shield, Building2, Bell, CheckCircle2,
  Loader2, Save, Clock, CalendarDays, Pencil, X,
  LogIn, LogOut, Plus, Trash2, Key, UserPlus, Activity,
  FileText, Building, ListChecks, Settings, RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/lib/auth";
import { cn } from "@/lib/utils";

const BASE = (import.meta.env.BASE_URL ?? "").replace(/\/$/, "");

async function apiFetch(path: string, opts?: RequestInit) {
  const token = localStorage.getItem("vendora_access");
  const res = await fetch(`${BASE}/api${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(opts?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

const FREQ_OPTIONS = [
  { value: "none",   label: "None",   description: "Don't send me digest emails" },
  { value: "daily",  label: "Daily",  description: "One email each morning with all new notifications" },
  { value: "weekly", label: "Weekly", description: "One email per week summarising all notifications" },
];

const DOW_OPTIONS = [
  { value: 0, label: "Monday" },
  { value: 1, label: "Tuesday" },
  { value: 2, label: "Wednesday" },
  { value: 3, label: "Thursday" },
  { value: 4, label: "Friday" },
  { value: 5, label: "Saturday" },
  { value: 6, label: "Sunday" },
];

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m} minutes ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h !== 1 ? "s" : ""} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d !== 1 ? "s" : ""} ago`;
}

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const [profileData, setProfileData] = useState<any>(null);

  // Name editing
  const [nameEditing, setNameEditing] = useState(false);
  const [nameValue, setNameValue] = useState("");
  const [nameSaving, setNameSaving] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Activity log
  const [activity, setActivity] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);

  // Digest prefs
  const [prefs, setPrefs] = useState<{ digestFrequency: string; digestDayOfWeek: number | null; digestLastSent: string | null }>({
    digestFrequency: "none",
    digestDayOfWeek: 0,
    digestLastSent: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiFetch("/users/me")
      .then(d => { setProfileData(d); setNameValue(d.name ?? ""); })
      .catch(() => setNameValue(user?.name ?? ""));
    apiFetch("/users/me/preferences")
      .then(d => setPrefs({ digestFrequency: d.digestFrequency ?? "none", digestDayOfWeek: d.digestDayOfWeek ?? 0, digestLastSent: d.digestLastSent ?? null }))
      .catch(() => {})
      .finally(() => setLoading(false));
    apiFetch("/users/me/activity?limit=25")
      .then(d => setActivity(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setActivityLoading(false));
  }, []);

  useEffect(() => {
    if (nameEditing) nameInputRef.current?.focus();
  }, [nameEditing]);

  const handleSaveName = async () => {
    if (!nameValue.trim()) return;
    setNameSaving(true);
    try {
      const d = await apiFetch("/users/me", {
        method: "PATCH",
        body: JSON.stringify({ name: nameValue.trim() }),
      });
      setProfileData(d);
      setUser({ ...user!, name: d.name });
      setNameEditing(false);
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2500);
    } catch (e) {
      console.error(e);
    } finally {
      setNameSaving(false);
    }
  };

  const handleSavePrefs = async () => {
    setSaving(true);
    try {
      const body: any = { digestFrequency: prefs.digestFrequency };
      if (prefs.digestFrequency === "weekly") body.digestDayOfWeek = prefs.digestDayOfWeek ?? 0;
      const d = await apiFetch("/users/me/preferences", {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setPrefs({ digestFrequency: d.digestFrequency, digestDayOfWeek: d.digestDayOfWeek ?? 0, digestLastSent: d.digestLastSent ?? null });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const displayName = profileData?.name ?? user?.name ?? "";
  const initials = displayName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

  return (
    <Layout>
      <PageHeader title="My Profile" subtitle="Your account details and notification preferences" />

      <div className="max-w-2xl mx-auto px-6 py-6 space-y-5">

        {/* Account details card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <User className="w-4 h-4 text-primary" /> Account Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-0">
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/20 text-blue-400 text-lg font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                {nameEditing ? (
                  <div className="flex items-center gap-2">
                    <Input
                      ref={nameInputRef}
                      value={nameValue}
                      onChange={e => setNameValue(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") handleSaveName(); if (e.key === "Escape") setNameEditing(false); }}
                      className="h-8 text-sm font-semibold max-w-xs"
                    />
                    <Button size="sm" className="h-7 text-xs gap-1" onClick={handleSaveName} disabled={nameSaving || !nameValue.trim()}>
                      {nameSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                      Save
                    </Button>
                    <button onClick={() => { setNameEditing(false); setNameValue(displayName); }} className="text-muted-foreground hover:text-foreground">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-base">{displayName}</p>
                    {nameSaved
                      ? <span className="text-xs text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Saved</span>
                      : (
                        <button
                          onClick={() => setNameEditing(true)}
                          className="text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                          title="Edit name"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )
                    }
                  </div>
                )}
                <p className="text-sm text-muted-foreground capitalize mt-0.5">
                  {(profileData?.role ?? user?.role ?? "").replace(/_/g, " ")}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-3 text-sm">
                <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground w-28 shrink-0">Email</span>
                <span className="font-medium">{profileData?.email ?? user?.email}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Shield className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground w-28 shrink-0">Role</span>
                <span className="font-medium capitalize">{(profileData?.role ?? user?.role ?? "").replace(/_/g, " ")}</span>
              </div>
              {(profileData?.departmentName ?? (user as any)?.departmentName) && (
                <div className="flex items-center gap-3 text-sm">
                  <Building2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground w-28 shrink-0">Department</span>
                  <span className="font-medium">{profileData?.departmentName ?? (user as any)?.departmentName}</span>
                </div>
              )}
              {profileData?.lastLogin && (
                <div className="flex items-center gap-3 text-sm">
                  <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground w-28 shrink-0">Last Login</span>
                  <span className="font-medium">
                    {new Date(profileData.lastLogin).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    <span className="text-muted-foreground/60 text-xs ml-2">({relativeTime(profileData.lastLogin)})</span>
                  </span>
                </div>
              )}
              {profileData?.createdAt && (
                <div className="flex items-center gap-3 text-sm">
                  <CalendarDays className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-muted-foreground w-28 shrink-0">Member Since</span>
                  <span className="font-medium">{new Date(profileData.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground/50 mt-4 pt-3 border-t border-border">
              Email cannot be changed. To update your role or department, contact a super-admin via User Management.
            </p>
          </CardContent>
        </Card>

        {/* Digest preferences card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary" /> Notification Digest
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading preferences…
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Choose how often you want a summary of your notifications delivered by email.
                  The digest includes all notifications since your last delivery.
                </p>

                <div className="space-y-2">
                  {FREQ_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setPrefs(p => ({ ...p, digestFrequency: opt.value }))}
                      className={cn(
                        "w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all",
                        prefs.digestFrequency === opt.value
                          ? "border-primary bg-primary/8 shadow-[0_0_0_1px] shadow-primary/30"
                          : "border-border hover:border-border/80 hover:bg-muted/30"
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full border-2 shrink-0 mt-0.5 flex items-center justify-center transition-colors",
                        prefs.digestFrequency === opt.value ? "border-primary" : "border-muted-foreground/30"
                      )}>
                        {prefs.digestFrequency === opt.value && (
                          <div className="w-2 h-2 rounded-full bg-primary" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{opt.label}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{opt.description}</p>
                      </div>
                    </button>
                  ))}
                </div>

                {prefs.digestFrequency === "weekly" && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-medium">Send on</p>
                    <div className="flex flex-wrap gap-1.5">
                      {DOW_OPTIONS.map(d => (
                        <button
                          key={d.value}
                          onClick={() => setPrefs(p => ({ ...p, digestDayOfWeek: d.value }))}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                            prefs.digestDayOfWeek === d.value
                              ? "bg-primary/15 border-primary/40 text-primary"
                              : "border-border text-muted-foreground hover:text-foreground hover:bg-muted/30"
                          )}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {prefs.digestLastSent && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Last digest sent {relativeTime(prefs.digestLastSent)}
                    <span className="text-muted-foreground/40">
                      ({new Date(prefs.digestLastSent).toLocaleDateString()})
                    </span>
                  </div>
                )}
                {!prefs.digestLastSent && prefs.digestFrequency !== "none" && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                    <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                    No digest sent yet — your first one will go out when the scheduler next runs.
                  </div>
                )}

                <Button onClick={handleSavePrefs} disabled={saving} className="gap-2" size="sm">
                  {saving
                    ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</>
                    : saved
                      ? <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Saved!</>
                      : <><Save className="w-3.5 h-3.5" /> Save Preferences</>
                  }
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activity Log card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" /> My Activity
              </span>
              {activityLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            {!activityLoading && activity.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-6 px-4">No activity recorded yet.</p>
            )}
            {activity.length > 0 && (
              <div className="divide-y divide-border">
                {activity.map((entry, i) => {
                  const cfg = ACTION_CONFIG[entry.action] ?? ACTION_CONFIG._default;
                  const Icon = cfg.icon;
                  const entityCfg = ENTITY_CONFIG[entry.entityType] ?? ENTITY_CONFIG._default;
                  const EntityIcon = entityCfg.icon;
                  return (
                    <div key={entry.id ?? i} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/10 transition-colors">
                      <div className={cn("w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5", cfg.bg)}>
                        <Icon className={cn("w-3.5 h-3.5", cfg.color)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground leading-snug">{entry.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={cn("inline-flex items-center gap-1 text-[10px] border rounded px-1.5 py-0.5 font-medium", entityCfg.cls)}>
                            <EntityIcon className="w-2.5 h-2.5" />
                            {entry.entityType.replace(/_/g, " ")}
                          </span>
                          {entry.ipAddress && (
                            <span className="text-[10px] text-muted-foreground/50">{entry.ipAddress}</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-muted-foreground/60 shrink-0 mt-1">
                        {entry.createdAt ? relativeTime(entry.createdAt) : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </Layout>
  );
}

/* ── Action & entity icon maps ─────────────────────────────────────────────── */
const ACTION_CONFIG: Record<string, { icon: any; color: string; bg: string }> = {
  login:            { icon: LogIn,       color: "text-blue-400",    bg: "bg-blue-500/15"    },
  logout:           { icon: LogOut,      color: "text-slate-400",   bg: "bg-slate-500/10"   },
  created:          { icon: Plus,        color: "text-emerald-400", bg: "bg-emerald-500/15" },
  updated:          { icon: Pencil,      color: "text-amber-400",   bg: "bg-amber-500/15"   },
  deleted:          { icon: Trash2,      color: "text-red-400",     bg: "bg-red-500/15"     },
  invited:          { icon: UserPlus,    color: "text-indigo-400",  bg: "bg-indigo-500/15"  },
  password_changed: { icon: Key,         color: "text-purple-400",  bg: "bg-purple-500/15"  },
  published:        { icon: CheckCircle2,color: "text-emerald-400", bg: "bg-emerald-500/15" },
  run:              { icon: RefreshCw,   color: "text-cyan-400",    bg: "bg-cyan-500/15"    },
  _default:         { icon: Activity,    color: "text-muted-foreground", bg: "bg-muted/40"  },
};

const ENTITY_CONFIG: Record<string, { icon: any; cls: string }> = {
  user:              { icon: User,        cls: "text-blue-400 bg-blue-500/10 border-blue-500/20"     },
  vendor:            { icon: Building,    cls: "text-violet-400 bg-violet-500/10 border-violet-500/20" },
  task:              { icon: ListChecks,  cls: "text-amber-400 bg-amber-500/10 border-amber-500/20"  },
  form:              { icon: FileText,    cls: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20"     },
  settings:          { icon: Settings,    cls: "text-slate-400 bg-slate-500/10 border-slate-500/20"  },
  report_schedule:   { icon: CalendarDays,cls: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
  _default:          { icon: Activity,    cls: "text-muted-foreground bg-muted/30 border-border"     },
};

