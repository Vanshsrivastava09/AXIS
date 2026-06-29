export default function CheckEmailPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="max-w-md rounded-3xl border border-border bg-card p-10 text-center">
        <h1 className="text-3xl font-bold">
          Check your email
        </h1>

        <p className="mt-5 text-muted-foreground">
          We've sent a verification email.

          <br />

          Click the verification link inside your inbox.

          <br /><br />

          After verifying your email you can sign in.
        </p>
      </div>
    </main>
  );
}