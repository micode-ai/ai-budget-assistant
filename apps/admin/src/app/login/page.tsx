"use client";

import { useState } from "react";
import { useAuth } from "@/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Shield } from "lucide-react";

export default function LoginPage() {
  const { login, loginTwoFactor } = useAuth();
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (challengeToken) {
        await loginTwoFactor(challengeToken, code.trim());
      } else {
        setChallengeToken(await login(email, password));
      }
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (challengeToken && status === 401) {
        // Either a wrong code or an expired challenge: read which.
        const body = await (err as { response: Response }).response.json().catch(() => null);
        if (body?.code === "TWO_FACTOR_CHALLENGE_EXPIRED") {
          setChallengeToken(null);
          setCode("");
          setError("Sign-in expired. Enter your password again.");
        } else {
          setError("Wrong code. Try the current one.");
        }
      } else if (status === 429) {
        setError("Too many attempts. Try again later.");
      } else {
        setError(err instanceof Error ? err.message : "Invalid credentials");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary">
            <Shield className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl">Admin Panel</CardTitle>
          <CardDescription>AI Budget Assistant</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {challengeToken ? (
              <div className="space-y-2">
                <Label htmlFor="code">Authenticator or recovery code</Label>
                <Input
                  id="code"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  autoFocus
                />
                <button
                  type="button"
                  className="text-sm underline text-muted-foreground"
                  onClick={() => {
                    setChallengeToken(null);
                    setCode("");
                    setError("");
                  }}
                >
                  Back to password
                </button>
              </div>
            ) : (
              <>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
              </>
            )}
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
