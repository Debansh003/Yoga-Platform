import { couponsService } from '../modules/coupons/coupons.service.js'
export function validateCoupon(input) {
  return couponsService.validateCoupon(input)
}
export { couponsService }
