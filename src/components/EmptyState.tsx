import type { ReactNode } from "react";
import { NewChatSuggestions } from "./NewChatSuggestions";

export function EmptyState({
  composer,
  ready = true,
  recent,
}: {
  ready?: boolean;
  composer: ReactNode;
  recent?: ReactNode;
}) {
  return (
    <section className="desk-welcome mx-auto w-full max-w-[34rem]">
      <div className="welcome-intro">
        <h1 id="start-heading" className="welcome-title text-balance">
          What do you want to compare?
        </h1>
      </div>
      <NewChatSuggestions ready={ready} />
      <div className="welcome-composer">{composer}</div>
      {recent}
    </section>
  );
}
