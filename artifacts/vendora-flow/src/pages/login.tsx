import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useLogin } from "@workspace/api-client-react";
import { useAuthStore } from "@/lib/auth";
import { Building2, Eye, EyeOff, Lock, Mail, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const BASE_URL = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";

interface SsoConfig {
  loginMode: string;
  ssoEnabled: boolean;
  ssoProvider?: string;
  ssoClientId?: string;
  ssoMetadataUrl?: string;
  ssoRedirectUrl?: string;
  appName: string;
  logoUrl?: string;
  landingQuoteText?: string;
  landingQuoteAuthor?: string;
  landingQuoteAuthorTitle?: string;
}

const SSO_PROVIDER_LABELS: Record<string, string> = {
  google: "Google",
  microsoft: "Microsoft",
  saml: "SSO",
  okta: "Okta",
};

const SSO_PROVIDER_ICONS: Record<string, string> = {
  google: "G",
  microsoft: "M",
  okta: "O",
  saml: "S",
};

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { login } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [ssoConfig, setSsoConfig] = useState<SsoConfig | null>(null);
  const [ssoLoading, setSsoLoading] = useState(false);

  const loginMutation = useLogin();

  useEffect(() => {
    fetch(`${BASE_URL}/api/settings/sso-config`)
      .then(r => r.json())
      .then(data => setSsoConfig(data))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const result = await loginMutation.mutateAsync({ data: { email, password } });
      login(result.accessToken, result.refreshToken, result.user as any);
      setLocation("/dashboard");
    } catch (err: any) {
      setError(err?.data?.detail ?? err?.message ?? "Invalid credentials");
    }
  };

  const handleSsoLogin = () => {
    if (!ssoConfig?.ssoMetadataUrl) return;
    setSsoLoading(true);
    const redirectUri = ssoConfig.ssoRedirectUrl || `${window.location.origin}${BASE_URL}/auth/callback`;
    const params = new URLSearchParams({
      client_id: ssoConfig.ssoClientId ?? "",
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
    });
    window.location.href = `${ssoConfig.ssoMetadataUrl}/authorize?${params}`;
  };

  const appName = ssoConfig?.appName ?? "VendoraFlow";
  const quoteText = ssoConfig?.landingQuoteText ?? "The platform that transformed how we onboard and manage our vendor ecosystem — from weeks to days.";
  const quoteAuthor = ssoConfig?.landingQuoteAuthor ?? "Rahul Mehta";
  const quoteAuthorTitle = ssoConfig?.landingQuoteAuthorTitle ?? "VP Procurement, Infosys";
  const authorInitials = quoteAuthor?.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() ?? "RM";

  const loginMode = ssoConfig?.loginMode ?? "password";
  const showPassword_ = loginMode === "password" || loginMode === "both";
  const showSso = (loginMode === "sso" || loginMode === "both") && ssoConfig?.ssoEnabled && ssoConfig?.ssoMetadataUrl;
  const ssoLabel = SSO_PROVIDER_LABELS[ssoConfig?.ssoProvider ?? ""] ?? "SSO";
  const ssoIcon = SSO_PROVIDER_ICONS[ssoConfig?.ssoProvider ?? ""] ?? "S";

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left panel */}
      <div className="hidden lg:flex w-[45%] bg-sidebar flex-col justify-between p-12 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-primary rounded-full translate-y-1/2 -translate-x-1/2" />
        </div>

        {/* Logo */}
        <div className="flex items-center gap-3 relative">
          {ssoConfig?.logoUrl ? (
            <img src={ssoConfig.logoUrl} alt={appName} className="h-9 object-contain" />
          ) : (
            <>
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <span className="text-sidebar-foreground font-bold text-lg tracking-tight">{appName}</span>
            </>
          )}
        </div>

        {/* Quote */}
        <div className="relative">
          <div className="text-4xl text-primary/30 font-serif mb-4 leading-none">"</div>
          <blockquote className="text-sidebar-foreground/85 text-xl font-light leading-relaxed mb-6">
            {quoteText}
          </blockquote>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm">
              {authorInitials}
            </div>
            <div>
              <p className="text-sidebar-foreground text-sm font-semibold">{quoteAuthor}</p>
              <p className="text-sidebar-foreground/50 text-xs">{quoteAuthorTitle}</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 relative">
          {[["2,000+", "Vendors managed"], ["99.9%", "Uptime SLA"], ["4x", "Faster onboarding"]].map(([val, label]) => (
            <div key={label} className="bg-sidebar-accent/30 rounded-lg px-3 py-3">
              <div className="text-primary text-xl font-bold">{val}</div>
              <div className="text-sidebar-foreground/50 text-xs mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="flex items-center justify-center w-8 h-8 rounded bg-primary">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-foreground">{appName}</span>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-foreground tracking-tight">Welcome back</h2>
            <p className="text-muted-foreground text-sm mt-1">Sign in to your workspace</p>
          </div>

          {/* SSO-only mode */}
          {loginMode === "sso" && showSso && (
            <div className="space-y-4">
              <Button
                type="button"
                variant="outline"
                className="w-full h-10 gap-3 text-sm font-medium"
                onClick={handleSsoLogin}
                disabled={ssoLoading}
              >
                {ssoLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <span className="w-5 h-5 rounded-sm bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                    {ssoIcon}
                  </span>
                )}
                {ssoLoading ? "Redirecting..." : `Continue with ${ssoLabel}`}
                {!ssoLoading && <ArrowRight className="w-4 h-4 ml-auto" />}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                You'll be redirected to your identity provider
              </p>
            </div>
          )}

          {/* Password mode / Both mode */}
          {showPassword_ && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="pl-9 pr-9"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="text-destructive text-sm bg-destructive/10 px-3 py-2 rounded-lg flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-destructive shrink-0" />
                  {error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
                {loginMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Signing in...</>
                ) : "Sign in"}
              </Button>

              {/* SSO divider in "both" mode */}
              {loginMode === "both" && showSso && (
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">or</span>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* SSO button in "both" mode */}
          {loginMode === "both" && showSso && (
            <Button
              type="button"
              variant="outline"
              className="w-full h-10 gap-3 text-sm"
              onClick={handleSsoLogin}
              disabled={ssoLoading}
            >
              {ssoLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span className="w-5 h-5 rounded-sm bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                  {ssoIcon}
                </span>
              )}
              {ssoLoading ? "Redirecting..." : `Continue with ${ssoLabel}`}
            </Button>
          )}

          <p className="text-center text-xs text-muted-foreground mt-6">
            Default: admin@vendoraflow.com / Admin@123
          </p>
        </div>
      </div>
    </div>
  );
}
