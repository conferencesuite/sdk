"use client";

import { X } from "lucide-react";
import { useId, useRef, useState } from "react";
import type { FileCheck } from "@conferencesuite/core/forms/upload";
import { SuiteError } from "@conferencesuite/core/errors";
import { ui } from "./classes";

type Props = {
  title: string;
  description?: string;
  helperText?: string;
  required: boolean;
  /** A required-field error from the form */
  error?: string;
  file: File | null;
  /** Ask the suite whether it takes this file. Its answer (and its words) are shown as given. */
  check: (file: File) => Promise<FileCheck>;
  onChange: (file: File | null) => void;
  /** Signed-out people on a members-only form cannot attach files */
  canAttach: boolean;
  onSignIn: () => void;
  /** "Uploading file 1 of 2" while the form is being sent */
  progress?: string;
};

const sizeLabel = (n: number) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * A form's file field: a native file input (keyboard and screen reader behaviour come for free) that asks
 * the suite about the file when it is picked, and says what the suite answered. Limits are the suite's:
 * nothing here knows a size or a type.
 */
export function FileField({ title, description, helperText, required, error, file, check, onChange, canAttach, onSignIn, progress }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const hint = [description, helperText].filter(Boolean).join(" ");
  const shownError = problem ?? error;
  const describedBy = [hint ? `${id}-hint` : "", shownError ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    setProblem(null);
    if (!next) return onChange(null);
    setChecking(true);
    onChange(null);
    try {
      const result = await check(next);
      if (result.ok) onChange(next);
      else {
        setProblem(result.message || `${next.name} was not accepted.`);
        if (inputRef.current) inputRef.current.value = "";
      }
    } catch (err) {
      setProblem(err instanceof SuiteError ? err.message : "We could not check this file. Try again.");
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setChecking(false);
    }
  }

  function clear() {
    onChange(null);
    setProblem(null);
    if (inputRef.current) inputRef.current.value = "";
    inputRef.current?.focus();
  }

  if (!canAttach) {
    return (
      <div className={ui.field}>
        <p className={ui.label}>
          {title}
          {required && <span aria-hidden="true"> *</span>}
        </p>
        <div role="status" className={ui.statusInfo}>
          <div>
            <p>Sign in to attach files.</p>
            <button type="button" className="btn btn-sm btn-primary mt-2" onClick={onSignIn}>
              Sign in
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className={ui.fieldError}>
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={ui.field}>
      <label htmlFor={id} className={ui.label}>
        {title}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-base-content/70">
          {hint}
        </p>
      )}
      <input
        ref={inputRef}
        id={id}
        type="file"
        className={`${ui.fileInput} ${shownError ? ui.inputInvalid : ""}`}
        onChange={pick}
        aria-invalid={!!shownError}
        aria-required={required || undefined}
        aria-describedby={describedBy}
      />
      <p role="status" aria-live="polite" className="text-sm">
        {checking ? "Checking the file…" : (progress ?? (file ? `Attached: ${file.name} (${sizeLabel(file.size)})` : ""))}
      </p>
      {file && (
        <button type="button" className="btn btn-ghost btn-sm self-start" onClick={clear}>
          <X className="size-4" aria-hidden="true" /> Remove {file.name}
        </button>
      )}
      {shownError && (
        <p id={`${id}-error`} role="alert" className={ui.fieldError}>
          {shownError}
        </p>
      )}
    </div>
  );
}
