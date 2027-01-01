export function getWhatsAppReminderUrl(member) {
  let phone = String(member.phone || '').replace(/\D/g, '');
  if (phone.startsWith('0')) phone = '92' + phone.slice(1);
  const fee = Number(member.monthly_fee || 0).toLocaleString('en-PK');
  const msg = `Assalam-o-Alaikum ${member.full_name}, aapki Flex Fit / GYM PRO ${member.membership_type} fee (Rs. ${fee}) due hai. Baraye meherbani payment clear karwa dein.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
