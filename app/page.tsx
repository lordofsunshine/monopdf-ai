import { PromptForm } from "@/components/PromptForm";

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-50 px-4 py-5 text-neutral-950 dark:bg-black dark:text-neutral-50 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-6">
        <header className="flex flex-col justify-between gap-3 border-b border-neutral-200 pb-5 dark:border-neutral-800 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              AI document generator
            </p>
            <h2 className="mt-1 text-xl font-medium tracking-normal">
              MonoPDF AI
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
            Clean content to verified PDF.
          </p>
        </header>
        <PromptForm />
      </div>
    </main>
  );
}
