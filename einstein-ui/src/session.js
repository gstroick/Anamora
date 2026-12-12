// Who is acting. Each role maps to a seeded employee so actor columns (owner_id, recorded_by, ...) are filled automatically.
import { rows, one, where } from './tables.js';
export const session = { role: 'care' };
export const ROLE_CODE = { care: 'care_coordinator', ops: 'operations', guide: 'guide', vet: 'veterinarian', aftercare: 'aftercare', mgmt: 'management' };
export function employeeFor(role = session.role) {
  const code = ROLE_CODE[role] || role; const er = one('hr.employee_role', (r) => r.role === code);
  return er ? er.employee_id : (rows('hr.employee')[0] || {}).employee_id;
}
export const me = () => employeeFor(session.role);
export const withRole = (code) => where('hr.employee_role', (r) => r.role === code).map((r) => r.employee_id);
