import { StartForm } from "@/components/StartForm";

// First onboarding step. Its own screen, so the landing page has one job: the Get started button.
export default function StartPage() {
  return (
    <main className="lesson">
      <StartForm />
    </main>
  );
}
