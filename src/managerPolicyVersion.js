import {novemberManagerGoals,NOVEMBER_MANAGER_GOALS,calculateNovemberManagerIncentive,NOVEMBER_MANAGER_POLICY_VERSION} from './novemberManagerPolicy.js';
import {decemberManagerGoals,DECEMBER_MANAGER_GOALS,calculateDecemberManagerIncentive,DECEMBER_MANAGER_POLICY_VERSION} from './decemberManagerPolicy.js';
export const isDecemberManagerPolicy=month=>String(month)>='2026-12';
export const managerGoalsForMonth=(store,month)=>isDecemberManagerPolicy(month)?decemberManagerGoals(store):novemberManagerGoals(store);
export const managerGoalRowsForMonth=month=>isDecemberManagerPolicy(month)?DECEMBER_MANAGER_GOALS:NOVEMBER_MANAGER_GOALS;
export const managerCalculatorForMonth=month=>isDecemberManagerPolicy(month)?calculateDecemberManagerIncentive:calculateNovemberManagerIncentive;
export const managerPolicyVersionForMonth=month=>isDecemberManagerPolicy(month)?DECEMBER_MANAGER_POLICY_VERSION:NOVEMBER_MANAGER_POLICY_VERSION;
