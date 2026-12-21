"use client";
import { Component, type ReactNode } from "react";
import { dispatchFillIntent } from "@/lib/refine-event";
type Props = { children: ReactNode; question?: string; close?: () => void; pending?: boolean };
export class ReplyRecovery extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(before: Props) {
    if (this.state.failed && before.pending && !this.props.pending)
      this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    const { question, close, pending } = this.props;
    const action = "min-h-11 text-left font-medium text-accent";
    return (
      <section className="space-y-2 border-l-2 border-line-strong bg-shell p-3 text-body text-ink">
        <p role="alert">
          {pending
            ? "Loading the full comparison…"
            : "This part of the comparison could not be displayed. Check the original terms before deciding."}
        </p>
        <div className="flex flex-wrap gap-x-4">
          {!pending && (
            <button
              type="button"
              className={action}
              onClick={() => this.setState({ failed: false })}
            >
              Try showing this section again
            </button>
          )}
          {question && (
            <button
              type="button"
              className={action}
              onClick={() => dispatchFillIntent(question, true)}
            >
              Add this question to the draft
            </button>
          )}
          {close && (
            <button type="button" className={action} onClick={close}>
              Return to chat
            </button>
          )}
        </div>
      </section>
    );
  }
}
