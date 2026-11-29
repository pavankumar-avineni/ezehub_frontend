import { Input } from '@/components/ui/input';

export function sanitizePhone10(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 10);
}

export function PhoneInput({ value, onChange, onValueChange, placeholder = '9876543210', ...props }) {
  const handleChange = (e) => {
    const cleaned = sanitizePhone10(e.target.value);
    if (onValueChange) {
      onValueChange(cleaned);
    } else if (onChange) {
      onChange({ ...e, target: { ...e.target, value: cleaned } });
    }
  };

  return (
    <Input
      type="tel"
      inputMode="numeric"
      maxLength={10}
      value={value || ''}
      onChange={handleChange}
      placeholder={placeholder}
      {...props}
    />
  );
}
