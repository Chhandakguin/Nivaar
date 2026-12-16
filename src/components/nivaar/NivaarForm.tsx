"use client";

import {
  useCallback,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { NivaarIcon, type NivaarIconName } from "./NivaarIcons";
import styles from "./nivaar.module.css";

export type NivaarLanguageCode = "en" | "hi" | "bn";

export interface NivaarFieldProps {
  id?: string;
  label: string;
  labelTone?: "on-cream" | "on-sky";
  required?: boolean;
  hint?: string;
  error?: string;
  children: (fieldProps: {
    id: string;
    describedBy: string | undefined;
    invalid: boolean;
  }) => ReactNode;
  className?: string;
}

export function NivaarField({
  id,
  label,
  labelTone = "on-cream",
  required = false,
  hint,
  error,
  children,
  className,
}: NivaarFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const invalid = Boolean(error);

  return (
    <div className={[styles.field, className ?? ""].filter(Boolean).join(" ")}>
      <label
        htmlFor={fieldId}
        className={[
          styles.fieldLabel,
          labelTone === "on-sky" ? styles.fieldLabelOnSky : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {label}
        {required ? (
          <span aria-hidden="true" style={{ marginInlineStart: "0.25rem" }}>
            *
          </span>
        ) : null}
      </label>

      {hint ? (
        <span id={hintId} className={styles.fieldHint}>
          {hint}
        </span>
      ) : null}

      {children({ id: fieldId, describedBy, invalid })}

      {error ? (
        <span id={errorId} className={styles.fieldError} role="alert">
          <NivaarIcon name="error" size={14} />
          <span>{error}</span>
        </span>
      ) : null}
    </div>
  );
}

export interface NivaarInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  leadingIcon?: NivaarIconName;
  subtleBorder?: boolean;
  controlSize?: "md" | "lg";
  invalid?: boolean;
}

export function NivaarInput({
  leadingIcon,
  subtleBorder = false,
  controlSize = "md",
  invalid = false,
  className,
  ...props
}: NivaarInputProps) {
  const inputEl = (
    <input
      aria-invalid={invalid ? "true" : undefined}
      className={[
        styles.input,
        controlSize === "lg" ? styles.inputLg : "",
        subtleBorder ? styles.inputSubtleBorder : "",
        leadingIcon ? styles.controlHasStartIcon : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );

  if (!leadingIcon) {
    return inputEl;
  }

  return (
    <div className={styles.controlWrap}>
      <span className={styles.controlIconStart} aria-hidden="true">
        <NivaarIcon name={leadingIcon} size={20} />
      </span>
      {inputEl}
    </div>
  );
}

export interface NivaarSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  leadingIcon?: NivaarIconName;
  subtleBorder?: boolean;
  controlSize?: "md" | "lg";
  invalid?: boolean;
}

export function NivaarSelect({
  leadingIcon,
  subtleBorder = false,
  controlSize = "md",
  invalid = false,
  className,
  children,
  ...props
}: NivaarSelectProps) {
  return (
    <div className={styles.controlWrap}>
      {leadingIcon ? (
        <span className={styles.controlIconStart} aria-hidden="true">
          <NivaarIcon name={leadingIcon} size={20} />
        </span>
      ) : null}
      <select
        aria-invalid={invalid ? "true" : undefined}
        className={[
          styles.select,
          controlSize === "lg" ? styles.selectLg : "",
          subtleBorder ? styles.selectSubtleBorder : "",
          leadingIcon ? styles.controlHasStartIcon : "",
          className ?? "",
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {children}
      </select>
      <span className={styles.controlIconEnd} aria-hidden="true">
        <NivaarIcon name="chevron_down" size={18} />
      </span>
    </div>
  );
}

export interface NivaarTextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  language?: NivaarLanguageCode;
  subtleBorder?: boolean;
  invalid?: boolean;
}

export function NivaarTextarea({
  language = "en",
  subtleBorder = false,
  invalid = false,
  className,
  ...props
}: NivaarTextareaProps) {
  const languageClass =
    language === "hi"
      ? styles.multilingualDevanagari
      : language === "bn"
        ? styles.multilingualBengali
        : "";

  return (
    <textarea
      lang={language}
      aria-invalid={invalid ? "true" : undefined}
      className={[
        styles.textarea,
        subtleBorder ? styles.inputSubtleBorder : "",
        languageClass,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}

export interface NivaarCheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  description?: string;
}

export function NivaarCheckbox({
  id,
  label,
  description,
  className,
  ...props
}: NivaarCheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const descId = description ? `${checkboxId}-desc` : undefined;

  return (
    <div className={className}>
      <label htmlFor={checkboxId} className={styles.checkboxRow}>
        <input
          id={checkboxId}
          type="checkbox"
          className={styles.checkbox}
          aria-describedby={descId}
          {...props}
        />
        <span className={styles.labelMd} style={{ color: "var(--nivaar-text-muted)" }}>
          {label}
        </span>
      </label>
      {description ? (
        <p
          id={descId}
          className={styles.fieldHint}
          style={{ margin: 0, paddingInlineStart: "1.75rem" }}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

export interface NivaarLanguageSelectorProps {
  value: NivaarLanguageCode;
  onChange: (language: NivaarLanguageCode) => void;
  label?: string;
}

const LANGUAGE_OPTIONS: ReadonlyArray<{
  code: NivaarLanguageCode;
  label: string;
  scriptClass?: string;
}> = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी", scriptClass: styles.multilingualDevanagari },
  { code: "bn", label: "বাংলা", scriptClass: styles.multilingualBengali },
];

export function NivaarLanguageSelector({
  value,
  onChange,
  label = "Select language",
}: NivaarLanguageSelectorProps) {
  return (
    <div
      role="group"
      aria-label={label}
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.25rem" }}
    >
      {LANGUAGE_OPTIONS.map((option) => {
        const isActive = value === option.code;
        return (
          <button
            key={option.code}
            type="button"
            lang={option.code}
            aria-pressed={isActive}
            onClick={() => onChange(option.code)}
            className={[
              styles.button,
              styles.focusRing,
              isActive ? styles.buttonPrimary : styles.buttonSecondary,
              option.scriptClass ?? styles.labelSm,
            ]
              .filter(Boolean)
              .join(" ")}
            style={{
              paddingInline: "0.875rem",
              paddingBlock: "0.375rem",
              borderColor: isActive
                ? "var(--nivaar-brand-cocoa)"
                : "var(--nivaar-border-subtle)",
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Helper hook implementing interaction-gated validation:
 * - No errors before blur or submit
 * - Re-validates on blur if touched, clears/rechecks on change once touched
 */
export function useNivaarFieldValidation(
  validate: (value: string) => string | undefined,
  initialValue = ""
) {
  const [value, setValue] = useState(initialValue);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  const onChange = useCallback(
    (nextValue: string) => {
      setValue(nextValue);
      if (touched) {
        setError(validate(nextValue));
      }
    },
    [touched, validate]
  );

  const onBlur = useCallback(() => {
    setTouched(true);
    setError(validate(value));
  }, [validate, value]);

  const validateNow = useCallback(() => {
    setTouched(true);
    const nextError = validate(value);
    setError(nextError);
    return nextError;
  }, [validate, value]);

  return { value, setValue, error, touched, onChange, onBlur, validateNow };
}
