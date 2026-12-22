export const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A stored date such as "2023-07-01" as "July 2023" */
export function monthLabel(date: string): string {
  const [year, month] = date.split("-");
  return `${monthNames[Number(month) - 1]} ${year}`;
}

/** A typed month such as "July 2023", "Jul 2023" or "2023-07" as the first of that month, or null when it isn't one */
export function parseMonth(text: string): string | null {
  const numbers = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text);
  if (numbers) return `${numbers[1]}-${numbers[2]}-01`;

  const words = /^([a-z]{3,}) (\d{4})$/i.exec(text);
  if (!words) return null;
  const monthIndex = monthNames.findIndex(name => name.toLowerCase().startsWith(words[1].toLowerCase()));
  if (monthIndex === -1) return null;
  return `${words[2]}-${String(monthIndex + 1).padStart(2, "0")}-01`;
}
