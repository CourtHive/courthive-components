import '../components/forms/styles';
import { openDatepicker, pickDay } from './helpers/datepickerHelpers';
import { renderField } from '../components/forms/renderField';
import { expect, waitFor, within } from 'storybook/test';
import { user } from './helpers/trustedUser';

export default {
  title: 'Foundations/Forms/Field',
  tags: ['autodocs'],
  render: ({ ...args }) => {
    const { field } = renderField(args);
    field.style.maxWidth = '400px';
    field.style.margin = '20px';
    return field;
  }
};

/**
 * Basic text input field
 */
export const TextInput = {
  args: {
    label: 'Username',
    field: 'username',
    placeholder: 'Enter your username',
    type: 'text'
  }
};

/**
 * Password field with icon
 */
export const PasswordField = {
  args: {
    label: 'Password',
    field: 'password',
    type: 'password',
    placeholder: 'Enter password',
    iconRight: 'fas fa-eye'
  }
};

/**
 * Email field with left icon
 */
export const EmailField = {
  args: {
    label: 'Email Address',
    field: 'email',
    type: 'email',
    placeholder: 'user@courthive.com',
    iconLeft: 'fas fa-envelope'
  }
};

/**
 * Number input field
 */
export const NumberField = {
  args: {
    label: 'Age',
    field: 'age',
    type: 'number',
    placeholder: '18',
    value: '25'
  }
};

/**
 * Select dropdown with options
 */
export const SelectDropdown = {
  args: {
    label: 'Country',
    field: 'country',
    options: [
      { label: 'Select a country...', value: '', disabled: true, selected: true },
      { label: 'United States', value: 'USA' },
      { label: 'United Kingdom', value: 'GBR' },
      { label: 'France', value: 'FRA' },
      { label: 'Spain', value: 'ESP' },
      { label: 'Germany', value: 'GER' }
    ]
  }
};

/**
 * Multi-select dropdown with tag chips and live value display
 */
export const MultiSelect = {
  render: ({ ...args }: any) => {
    const container = document.createElement('div');
    container.style.maxWidth = '400px';
    container.style.margin = '20px';

    const valuesDiv = document.createElement('div');
    valuesDiv.style.cssText =
      'margin-top: 12px; padding: 8px 12px; border: 1px dashed var(--chc-border-primary, #dbdbdb); border-radius: 4px; font-size: 0.9em; color: var(--chc-text-secondary, #666);';

    function updateDisplay(element: any) {
      const vals: string[] = element?.selectedValues ?? [];
      valuesDiv.textContent = vals.length ? `Selected: ${vals.join(', ')}` : 'No values selected';
    }

    const originalOnChange = args.onChange;
    args.onChange = (e: Event, item: any) => {
      updateDisplay(item.options ? (e.target as any)?.closest?.('[class]')?.parentElement : e.target);
      if (originalOnChange) originalOnChange(e, item);
    };

    const { field, inputElement } = renderField(args);
    container.appendChild(field);

    // wire onChange to the element itself so we capture changes
    if (inputElement) {
      inputElement.addEventListener('change', () => updateDisplay(inputElement));
      updateDisplay(inputElement);
    }

    container.appendChild(valuesDiv);
    return container;
  },
  args: {
    label: 'Select Sports',
    field: 'sports',
    multiple: true,
    options: [
      { label: 'Tennis', value: 'tennis' },
      { label: 'Basketball', value: 'basketball', selected: true },
      { label: 'Soccer', value: 'soccer' },
      { label: 'Swimming', value: 'swimming', selected: true },
      { label: 'Running', value: 'running' }
    ]
  }
};

/**
 * Checkbox field
 */
export const Checkbox = {
  args: {
    label: 'I agree to the terms and conditions',
    field: 'agree',
    id: 'agreeCheckbox',
    checkbox: true,
    checked: false,
    intent: 'is-success'
  }
};

/**
 * Checked checkbox with custom color
 */
export const CheckedCheckbox = {
  args: {
    label: 'Remember me',
    field: 'remember',
    id: 'rememberCheckbox',
    checkbox: true,
    checked: true,
    intent: 'is-info',
    color: '#4a90e2'
  }
};

/**
 * A checkbox is a real, named control the keyboard reaches: Tab focuses it, Space toggles it, and its box shows the
 * focus. The input is hidden only visually; `display: none` had taken every checkbox and radio drawn by this stylesheet
 * out of the tab order and the accessibility tree (27 December 2026).
 */
export const CheckboxFromTheKeyboard = {
  args: { label: 'Auto-promote provider feeds', field: 'autoPromote', id: 'keyboardCheckbox', checkbox: true },
  render: (args: any) => {
    const host = document.createElement('div');
    host.style.margin = '20px';
    const before = document.createElement('button');
    before.type = 'button';
    before.textContent = 'Before';
    const { field } = renderField(args);
    host.append(before, field);
    return host;
  },
  play: async ({ canvasElement }) => {
    const checkbox = within(canvasElement).getByRole('checkbox', { name: 'Auto-promote provider feeds' });
    (canvasElement.querySelector('button') as HTMLButtonElement).focus();
    await user.tab();
    expect(document.activeElement).toBe(checkbox);
    await user.keyboard(' ');
    await waitFor(() => expect((checkbox as HTMLInputElement).checked).toBe(true));
    const box = getComputedStyle(checkbox.nextElementSibling!, '::before');
    expect(box.outlineStyle).toBe('solid');
    expect(box.outlineWidth).toBe('2px');
  }
};

/**
 * Radio button group
 */
export const RadioGroup = {
  args: {
    radio: true,
    id: 'gender',
    label: 'Gender',
    options: [
      { text: 'Male', checked: true },
      { text: 'Female', checked: false },
      { text: 'Other', checked: false }
    ]
  }
};

/**
 * Text field with validation
 */
export const WithValidation = {
  args: {
    label: 'Username (min 5 characters)',
    field: 'username',
    placeholder: 'Enter username',
    validator: (value: string) => value.length >= 5,
    error: 'Username must be at least 5 characters'
  }
};

/**
 * Email validation field
 */
export const EmailValidation = {
  args: {
    label: 'Email Address',
    field: 'email',
    type: 'email',
    placeholder: 'user@courthive.com',
    iconLeft: 'fas fa-envelope',
    validator: (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    error: 'Please enter a valid email address'
  }
};

/**
 * Disabled field
 */
export const DisabledField = {
  args: {
    label: 'Read Only Field',
    field: 'readonly',
    value: 'This field is disabled',
    disabled: true
  }
};

/**
 * Field with help text
 */
export const WithHelpText = {
  args: {
    label: 'API Key',
    field: 'apiKey',
    options: [
      { label: 'Production', value: 'prod' },
      { label: 'Development', value: 'dev', selected: true }
    ],
    help: {
      text: 'Select the environment for your API key',
      visible: true
    }
  }
};

/**
 * Date picker field
 */
export const DatePicker = {
  args: {
    label: 'Date of Birth',
    field: 'birthday',
    placeholder: 'YYYY-MM-DD',
    date: true,
    maxDate: new Date()
  },
  // The picker is loaded on first use, so it attaches after render; this drives the real one with a real click.
  play: async ({ canvasElement }) => {
    const input = canvasElement.querySelector('input')!;
    const picker = await openDatepicker(input);
    // The 1st is never after `maxDate` (today), so it is always pickable.
    const expected = await pickDay(picker, 1);
    await waitFor(() => expect(input.value).toBe(expected));
  }
};

/**
 * Field with custom width
 */
export const CustomWidth = {
  args: {
    label: 'Short Field',
    field: 'short',
    width: '150px',
    placeholder: 'Narrow input'
  }
};

/**
 * Hidden field
 */
export const HiddenField = {
  args: {
    label: 'This field is hidden',
    field: 'hidden',
    visible: false,
    placeholder: 'You should not see this'
  }
};

/**
 * Static text (no input)
 */
export const StaticText = {
  args: {
    text: '<strong>Important Notice:</strong> Please read the instructions below before proceeding.',
    id: 'notice'
  }
};

/**
 * Field with onChange handler
 */
export const WithOnChange = {
  args: {
    label: 'Type something',
    field: 'liveUpdate',
    placeholder: 'Type to see updates',
    onInput: (e: Event) => {
      const target = e.target as HTMLInputElement;
      console.log('Input value:', target.value);
    }
  }
};

/**
 * Select-on-focus field
 */
export const SelectOnFocus = {
  args: {
    label: 'Click to select all',
    field: 'selectAll',
    value: 'This text will be selected when you click',
    selectOnFocus: true
  }
};

/**
 * Field with data attributes
 */
export const WithDataAttributes = {
  args: {
    label: 'Categorized Select',
    field: 'category',
    dataPlaceholder: 'Choose a category',
    dataType: 'category',
    options: [
      { label: 'Electronics', value: 'electronics' },
      { label: 'Clothing', value: 'clothing' },
      { label: 'Food', value: 'food' }
    ]
  }
};

/**
 * Option labels are HTML, as they are for the single select: a caller escapes a name and both selects show it
 * decoded. Markup in a label shows as text in the multi-select's tags and rows, never as live elements.
 */
export const MultiSelectEscapedLabels = {
  render: () => {
    const container = document.createElement('div');
    container.style.maxWidth = '420px';
    const { field } = renderField({
      label: 'Events listed publicly',
      field: 'events',
      multiple: true,
      options: [
        { label: 'Men&#39;s Singles', value: 'ms', selected: true },
        { label: 'Women&#39;s Doubles &amp; Mixed', value: 'wd', selected: true },
        { label: '<b>Bold</b> attempt', value: 'b', selected: true }
      ]
    });
    container.appendChild(field);
    return container;
  },
  play: async ({ canvasElement }) => {
    const tags = await waitFor(() => {
      const found = [...canvasElement.querySelectorAll('span')].filter((el) =>
        /Singles|Doubles|attempt/.test(el.textContent ?? '')
      );
      expect(found.length).toBeGreaterThan(0);
      return found;
    });
    const texts = tags.map((el) => el.textContent);
    await expect(texts.some((text) => text?.startsWith("Men's Singles"))).toBe(true);
    await expect(texts.some((text) => text?.startsWith("Women's Doubles & Mixed"))).toBe(true);
    await expect(texts.some((text) => text?.includes('&#39;') || text?.includes('&amp;'))).toBe(false);
    // markup is text, never an element
    await expect(canvasElement.querySelector('b')).toBeNull();
    await expect(texts.some((text) => text?.startsWith('Bold attempt'))).toBe(true);
  }
};
