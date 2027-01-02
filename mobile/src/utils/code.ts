/**
 * The 6-digit code in whatever was typed or pasted. Handles "123 456" and a whole line copied
 * from the email, such as "Your code is 123456".
 */
export function codeFrom(text: string): string {
  const whole = text.match(/(?:^|\D)(\d{6})(?!\d)/);
  return whole ? whole[1] : text.replace(/\D/g, '').slice(0, 6);
}
