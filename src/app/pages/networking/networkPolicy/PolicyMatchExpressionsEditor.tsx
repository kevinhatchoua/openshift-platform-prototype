import {
  Button,
  FormGroup,
  FormHelperText,
  FormSelect,
  FormSelectOption,
  TextInput,
} from "@patternfly/react-core";
import PlusCircleIcon from "@patternfly/react-icons/dist/esm/icons/plus-circle-icon";
import TrashIcon from "@patternfly/react-icons/dist/esm/icons/trash-icon";
import type { MatchExpressionRow, PolicyMatchExpressionsEditorProps } from "./types";

const OPERATORS = ["In", "NotIn", "Exists", "DoesNotExist"] as const;

export function validateMatchExpression(row: MatchExpressionRow): string | null {
  if (!row.key.trim()) return "Key is required.";
  if (!OPERATORS.includes(row.operator as (typeof OPERATORS)[number])) return "Choose a valid operator.";
  if ((row.operator === "In" || row.operator === "NotIn") && !row.values.trim()) {
    return "Values are required for In and NotIn.";
  }
  return null;
}

export function rowsFromRecord(
  expressions: { key: string; operator: string; values: string }[]
): MatchExpressionRow[] {
  if (expressions.length === 0) return [];
  return expressions.map((expression) => ({
    key: expression.key,
    operator: expression.operator,
    values: expression.values,
  }));
}

export function rowsToRecord(rows: MatchExpressionRow[]): { key: string; operator: string; values: string }[] {
  return rows
    .filter((row) => row.key.trim())
    .map((row) => ({
      key: row.key.trim(),
      operator: row.operator,
      values: row.operator === "Exists" || row.operator === "DoesNotExist" ? "" : row.values.trim(),
    }));
}

export function PolicyMatchExpressionsEditor({
  expressions,
  onChange,
  fieldIdPrefix = "policy-match",
}: PolicyMatchExpressionsEditorProps) {
  const validationErrors = expressions.map((row) => validateMatchExpression(row)).filter(Boolean);

  return (
    <FormGroup label="Pod selector matchExpressions" fieldId={`${fieldIdPrefix}-group`}>
      {expressions.length === 0 ? (
        <FormHelperText>
          No match expressions. Pods are selected with matchLabels only. Add an expression for advanced selectors.
        </FormHelperText>
      ) : null}
      {expressions.map((row, index) => {
        const error = validateMatchExpression(row);
        const fieldId = `${fieldIdPrefix}-${index}`;
        const valuesRequired = row.operator === "In" || row.operator === "NotIn";
        return (
          <div key={fieldId} className="pf-v6-u-mb-md">
            <div className="pf-v6-l-flex pf-m-gap-sm pf-m-align-items-flex-end pf-m-wrap">
              <FormGroup label="Key" fieldId={`${fieldId}-key`} isRequired>
                <TextInput
                  id={`${fieldId}-key`}
                  aria-label={`Match expression ${index + 1} key`}
                  value={row.key}
                  validated={error && !row.key.trim() ? "error" : "default"}
                  onChange={(_event, value) => {
                    const next = [...expressions];
                    next[index] = { ...row, key: value };
                    onChange(next);
                  }}
                />
              </FormGroup>
              <FormGroup label="Operator" fieldId={`${fieldId}-op`} isRequired>
                <FormSelect
                  id={`${fieldId}-op`}
                  aria-label={`Match expression ${index + 1} operator`}
                  value={row.operator}
                  onChange={(_event, value) => {
                    const next = [...expressions];
                    next[index] = { ...row, operator: value };
                    onChange(next);
                  }}
                >
                  {OPERATORS.map((operator) => (
                    <FormSelectOption key={operator} label={operator} value={operator} />
                  ))}
                </FormSelect>
              </FormGroup>
              <FormGroup label="Values" fieldId={`${fieldId}-values`} isRequired={valuesRequired}>
                <TextInput
                  id={`${fieldId}-values`}
                  aria-label={`Match expression ${index + 1} values`}
                  value={row.values}
                  isDisabled={!valuesRequired}
                  validated={error && valuesRequired && !row.values.trim() ? "error" : "default"}
                  onChange={(_event, value) => {
                    const next = [...expressions];
                    next[index] = { ...row, values: value };
                    onChange(next);
                  }}
                />
              </FormGroup>
              <Button
                variant="plain"
                aria-label={`Remove match expression ${index + 1}`}
                onClick={() => onChange(expressions.filter((_, rowIndex) => rowIndex !== index))}
              >
                <TrashIcon />
              </Button>
            </div>
            {error ? (
              <FormHelperText>
                <span role="alert">{error}</span>
              </FormHelperText>
            ) : null}
          </div>
        );
      })}
      {validationErrors.length > 0 && expressions.length > 0 ? (
        <FormHelperText>Fix validation errors before you save.</FormHelperText>
      ) : null}
      <Button
        variant="link"
        icon={<PlusCircleIcon />}
        onClick={() => onChange([...expressions, { key: "", operator: "In", values: "" }])}
      >
        Add match expression
      </Button>
    </FormGroup>
  );
}