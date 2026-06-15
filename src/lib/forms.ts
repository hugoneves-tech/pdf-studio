import {
  PDFDocument,
  PDFTextField,
  PDFCheckBox,
  PDFRadioGroup,
  PDFDropdown,
  PDFOptionList,
} from 'pdf-lib';

export type FormFieldKind = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'optionlist' | 'unknown';

export interface FormFieldInfo {
  name: string;
  kind: FormFieldKind;
  value: string;
  checked?: boolean;
  options?: string[];
}

/** Lê os campos de formulário (AcroForm) de um PDF. */
export async function readFormFields(bytes: Uint8Array): Promise<FormFieldInfo[]> {
  const doc = await PDFDocument.load(bytes.slice(0));
  const form = doc.getForm();
  return form.getFields().map((f) => {
    const name = f.getName();
    if (f instanceof PDFTextField) {
      return { name, kind: 'text', value: f.getText() ?? '' };
    }
    if (f instanceof PDFCheckBox) {
      return { name, kind: 'checkbox', value: '', checked: f.isChecked() };
    }
    if (f instanceof PDFRadioGroup) {
      return { name, kind: 'radio', value: f.getSelected() ?? '', options: f.getOptions() };
    }
    if (f instanceof PDFDropdown) {
      return { name, kind: 'dropdown', value: f.getSelected()[0] ?? '', options: f.getOptions() };
    }
    if (f instanceof PDFOptionList) {
      return { name, kind: 'optionlist', value: f.getSelected()[0] ?? '', options: f.getOptions() };
    }
    return { name, kind: 'unknown', value: '' };
  });
}

export interface FormValue {
  name: string;
  value: string;
  checked?: boolean;
}

/** Preenche os campos e devolve novos bytes. flatten=true torna-os não editáveis. */
export async function fillFormFields(
  bytes: Uint8Array,
  values: FormValue[],
  flatten = false,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes.slice(0));
  const form = doc.getForm();
  for (const v of values) {
    const field = form.getFieldMaybe(v.name);
    if (!field) continue;
    if (field instanceof PDFTextField) {
      field.setText(v.value);
    } else if (field instanceof PDFCheckBox) {
      if (v.checked) field.check();
      else field.uncheck();
    } else if (field instanceof PDFRadioGroup) {
      if (v.value) field.select(v.value);
    } else if (field instanceof PDFDropdown) {
      if (v.value) field.select(v.value);
    } else if (field instanceof PDFOptionList) {
      if (v.value) field.select(v.value);
    }
  }
  if (flatten) form.flatten();
  return doc.save();
}
