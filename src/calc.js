// Cash-on-delivery and break-even maths. Rates are percentages (0-100).
const round = (n, d = 2) => (Number.isFinite(n) ? Number(n.toFixed(d)) : null);

/** All results are per order placed, which is what ad platforms count as a purchase. */
export function codProfit({ price, product_cost, shipping, return_shipping = 0, packaging = 0, confirmation_rate, delivery_rate, payment_fee_rate = 0, damage_rate = 0, ad_cost_per_order = 0, orders_per_day = 0 }) {
  const c = confirmation_rate / 100;
  const d = delivery_rate / 100;
  const perDelivered = price * (1 - payment_fee_rate / 100) - product_cost;
  const perRefused = return_shipping + product_cost * (damage_rate / 100);
  const outbound = shipping + packaging;
  const beforeAds = c * d * perDelivered - c * outbound - c * (1 - d) * perRefused;
  const profit = beforeAds - ad_cost_per_order;
  const breakEvenDelivery = perDelivered + perRefused > 0 ? (c * (outbound + perRefused) + ad_cost_per_order) / (c * (perDelivered + perRefused)) : NaN;
  return {
    profit_per_order_placed: round(profit),
    profit_per_delivered_order: round(profit / (c * d)),
    delivered_share_of_orders_pct: round(c * d * 100, 1),
    max_ad_cost_per_order: beforeAds > 0 ? round(beforeAds) : 0,
    break_even_platform_roas: beforeAds > 0 ? round(price / beforeAds) : null,
    current_platform_roas: ad_cost_per_order > 0 ? round(price / ad_cost_per_order) : null,
    break_even_delivery_rate_pct: breakEvenDelivery > 0 && breakEvenDelivery <= 1 ? round(breakEvenDelivery * 100, 1) : null,
    monthly_profit_30_days: orders_per_day > 0 ? round(profit * orders_per_day * 30) : null,
    verdict: beforeAds <= 0 ? 'loses_money_before_ads' : profit < 0 ? 'loses_money' : profit === 0 ? 'break_even' : 'profitable',
  };
}

export function breakEvenRoas({ order_value, product_cost, shipping = 0, other_costs = 0, payment_fee_rate = 0, return_rate = 0, target_profit_rate = 0, current_roas }) {
  const kept = order_value * (1 - return_rate / 100);
  const room = kept - product_cost * (1 - return_rate / 100) - shipping - other_costs - kept * (payment_fee_rate / 100);
  const afterTarget = room - (target_profit_rate / 100) * order_value;
  return {
    break_even_roas: room > 0 ? round(order_value / room) : null,
    max_cost_per_purchase: room > 0 ? round(room) : 0,
    roas_for_target_profit: afterTarget > 0 ? round(order_value / afterTarget) : null,
    contribution_margin_pct: round((room / order_value) * 100, 1),
    profit_per_order_at_current_roas: current_roas ? round(room - order_value / current_roas) : null,
    verdict: room <= 0 ? 'loses_money_before_ads' : !current_roas ? null : current_roas < order_value / room ? 'below_break_even' : afterTarget > 0 && current_roas >= order_value / afterTarget ? 'meets_target' : 'above_break_even_below_target',
  };
}
