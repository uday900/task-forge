export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isMemberOnLeave(member, date = new Date()) {
  const today = getLocalDateString(date);
  return Boolean(
    member?.leaveStartDate &&
    member?.leaveEndDate &&
    member.leaveStartDate <= today &&
    member.leaveEndDate >= today
  );
}

export function getMemberLeaveDays(member) {
  if (!member?.leaveStartDate || !member?.leaveEndDate) return 0;
  const start = Date.parse(`${member.leaveStartDate}T00:00:00Z`);
  const end = Date.parse(`${member.leaveEndDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
}
