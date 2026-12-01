export const SALES_EXPENSE_CATEGORIES=Object.freeze(['오퍼','케이스','고객 사은품','판촉','기타']);
export const expenseCategoryOptions=current=>current&&!SALES_EXPENSE_CATEGORIES.includes(current)?[...SALES_EXPENSE_CATEGORIES,current]:SALES_EXPENSE_CATEGORIES;
