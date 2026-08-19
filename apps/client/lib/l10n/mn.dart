class Mn {
  static const app = 'Kaikei';
  static const login = 'Нэвтрэх';
  static const email = 'И-мэйл';
  static const password = 'Нууц үг';
  static const dashboard = 'Хянах самбар';
  static const journal = 'Ерөнхий журнал';
  static const accounts = 'Дансны төлөвлөгөө';
  static const reports = 'Тайлан';
  static const subledgers = 'Туслах бүртгэл';
  static const payroll = 'Цалин / Цаг';
  static const retailPos = 'Жижиглэн POS';
  static const fnbPos = 'Үйлчилгээний POS';
  static const costing = 'Өртөг зардал';
  static const settings = 'Тохиргоо';
  static const logout = 'Гарах';
  static const save = 'Хадгалах';
  static const post = 'Батлах';
  static const create = 'Үүсгэх';
  static const debit = 'Дебет';
  static const credit = 'Кредит';
  static const excel = 'Excel';
  static const print = 'Хэвлэх';
  static const edit = 'Засах';
  static const delete = 'Устгах';
  static const cancel = 'Болих';
  static const voidEntry = 'Цуцлах';
  static const notes = 'Тодруулга';
  static const search = 'Хайх';

  static String col(String key) => _cols[key] ?? key;

  static String cell(dynamic value) {
    if (value == null) {
      return '';
    }
    if (value is bool) {
      return value ? 'Тийм' : 'Үгүй';
    }
    if (value is String) {
      return _vals[value] ?? value;
    }
    return '$value';
  }

  static const _cols = <String, String>{
    'code': 'Код',
    'name': 'Нэр',
    'nameMn': 'Нэр',
    'position': 'Албан тушаал',
    'baseSalary': 'Үндсэн цалин',
    'date': 'Огноо',
    'in': 'Ирсэн',
    'out': 'Гарсан',
    'late': 'Хоцорсон',
    'absent': 'Тасалсан',
    'year': 'Жил',
    'month': 'Сар',
    'status': 'Төлөв',
    'employees': 'Ажилтан',
    'net': 'Цэвэр',
    'days': 'Хоног',
    'gross': 'Нийт',
    'SI': 'НДШ',
    'PIT': 'ХХОАТ',
    'finished': 'Бэлэн бүтээгдэхүүн',
    'outputQty': 'Гарц',
    'components': 'Бүрэлдэхүүн',
    'bom': 'Жор',
    'item': 'Бараа',
    'qty': 'Тоо',
    'unitCost': 'Нэгж өртөг',
    'table': 'Ширээ',
    'lines': 'Мөр',
    'total': 'Нийт',
    'isCustomer': 'Харилцагч',
    'isSupplier': 'Нийлүүлэгч',
    'asOf': 'Огноо',
    'debit': 'Дебет',
    'credit': 'Кредит',
    'statement': 'Тайлан',
    'lineKey': 'Мөр',
    'account': 'Данс',
    'sku': 'Барааны код',
    'acquisitionCost': 'Худалдан авалтын өртөг',
    'accumulatedDep': 'Хуримтлагдсан элэгдэл',
    'usefulLifeMonths': 'Ашиглалт (сар)',
    'class': 'Ангилал',
    'kind': 'Төрөл',
    'normalBalance': 'Хэвийн үлдэгдэл',
    'labelMn': 'Гарчиг',
    'amount': 'Дүн',
    'number': 'Дугаар',
    'type': 'Төрөл',
    'description': 'Тайлбар',
    'ar': 'Авлага',
    'ap': 'Өглөг',
    'unit': 'Хэмжих нэгж',
    'onHand': 'Үлдэгдэл',
    'avgCost': 'Дундаж өртөг',
    'sellPrice': 'Борлуулах үнэ',
    'runs': 'Тооцоо',
    'postedRuns': 'Батлагдсан',
    'socialEmployee': 'НДШ',
    'pit': 'ХХОАТ',
    'lastPeriod': 'Сүүлийн үе',
    'accountId': 'Данс',
    'balance': 'Үлдэгдэл',
    'assets': 'Хөрөнгө',
    'liabilities': 'Өр төлбөр',
    'equity': 'Өмч',
    'netIncome': 'Цэвэр ашиг',
    'balanced': 'Тэнцсэн',
    'revenue': 'Орлого',
    'expense': 'Зардал',
    'inflow': 'Орлого',
    'outflow': 'Зарлага',
    'openingEquity': 'Эхний өмч',
    'closingEquity': 'Эцсийн өмч',
    'change': 'Өөрчлөлт',
    'period': 'Үе',
  };

  static const _vals = <String, String>{
    'DRAFT': 'Ноорог',
    'POSTED': 'Батлагдсан',
    'VOID': 'Цуцлагдсан',
    'ASSET': 'Хөрөнгө',
    'LIABILITY': 'Өр төлбөр',
    'EQUITY': 'Өмч',
    'REVENUE': 'Орлого',
    'EXPENSE': 'Зардал',
    'DEBIT': 'Дебет',
    'CREDIT': 'Кредит',
    'CASH': 'Мөнгөн хөрөнгө',
    'BANK': 'Банк',
    'AR': 'Авлага',
    'AP': 'Өглөг',
    'INVENTORY': 'Бараа материал',
    'FIXED_ASSET': 'Үндсэн хөрөнгө',
    'ACCUM_DEPRECIATION': 'Хуримтлагдсан элэгдэл',
    'VAT_INPUT': 'НӨАТ авлага',
    'VAT_OUTPUT': 'НӨАТ өглөг',
    'SALARY_EXPENSE': 'Цалингийн зардал',
    'SALARY_PAYABLE': 'Цалингийн өглөг',
    'SOCIAL_INSURANCE': 'НДШ',
    'PIT_PAYABLE': 'ХХОАТ өглөг',
    'COGS': 'ББӨ',
    'SALES': 'Борлуулалт',
    'OTHER': 'Бусад',
    'GENERAL': 'Ерөнхий',
    'PAYROLL': 'Цалин',
    'DEPRECIATION': 'Элэгдэл',
    'PRODUCTION': 'Үйлдвэрлэл',
    'POS': 'POS',
    'PLANNED': 'Төлөвлөсөн',
    'IN_PROGRESS': 'Явагдаж байна',
    'COMPLETED': 'Дууссан',
    'OPEN': 'Нээлттэй',
    'SERVED': 'Үйлчилсэн',
    'PAID': 'Төлсөн',
    'RETAIL': 'Жижиглэн',
    'FNB': 'Үйлчилгээ',
    'position': 'Санхүүгийн байдал',
    'income': 'Орлого',
  };
}
