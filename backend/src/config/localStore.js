/**
 * Local in-memory DynamoDB emulator for offline development and Jest testing.
 * Supports Put, Get, Update, Delete, Query (with GSI and KeyConditionExpression),
 * ConditionExpression checks, and atomic TransactWrite operations.
 */
export class ConditionalCheckFailedError extends Error {
  constructor(message = 'The conditional request failed') {
    super(message);
    this.name = 'ConditionalCheckFailedException';
  }
}

export class TransactionCanceledError extends Error {
  constructor(message = 'Transaction cancelled', cancellationReasons = []) {
    super(message);
    this.name = 'TransactionCanceledException';
    this.CancellationReasons = cancellationReasons;
  }
}

const clone = (obj) => (obj === undefined ? undefined : JSON.parse(JSON.stringify(obj)));

export class LocalDynamoStore {
  constructor() {
    this.tables = new Map();
    this.reset();
  }

  reset() {
    this.tables.clear();
    this.tables.set('GiftAWayMain', new Map());
    this.tables.set('GiftAWayAssignments', new Map());
  }

  ensureTable(tableName) {
    if (!this.tables.has(tableName)) {
      this.tables.set(tableName, new Map());
    }
    return this.tables.get(tableName);
  }

  makeKey(pk, sk) {
    return `${pk}||${sk}`;
  }

  evaluateCondition(existingItem, conditionExpression, names = {}, values = {}) {
    if (!conditionExpression) return true;

    const clauses = conditionExpression.split(/\s+AND\s+/i).map((c) => c.trim());

    for (const clause of clauses) {
      if (/^attribute_not_exists\(([^)]+)\)$/i.test(clause)) {
        const attrRaw = clause.match(/^attribute_not_exists\(([^)]+)\)$/i)[1].trim();
        const attr = names[attrRaw] || attrRaw;
        if (existingItem && existingItem[attr] !== undefined) {
          return false;
        }
        continue;
      }

      if (/^attribute_exists\(([^)]+)\)$/i.test(clause)) {
        const attrRaw = clause.match(/^attribute_exists\(([^)]+)\)$/i)[1].trim();
        const attr = names[attrRaw] || attrRaw;
        if (!existingItem || existingItem[attr] === undefined) {
          return false;
        }
        continue;
      }

      const eqMatch = clause.match(/^([^\s=<>!]+)\s*=\s*([^\s]+)$/);
      if (eqMatch) {
        const attr = names[eqMatch[1]] || eqMatch[1];
        const expected = values[eqMatch[2]];
        if (!existingItem || existingItem[attr] !== expected) {
          return false;
        }
        continue;
      }

      const neqMatch = clause.match(/^([^\s=<>!]+)\s*<>\s*([^\s]+)$/);
      if (neqMatch) {
        const attr = names[neqMatch[1]] || neqMatch[1];
        const unexpected = values[neqMatch[2]];
        if (existingItem && existingItem[attr] === unexpected) {
          return false;
        }
        continue;
      }
    }

    return true;
  }

  applyUpdateExpression(item, updateExpression, names = {}, values = {}) {
    const updated = clone(item) || {};
    const setMatch = updateExpression.match(/^SET\s+(.+)$/i);
    if (!setMatch) return updated;

    const assignments = setMatch[1].split(',').map((s) => s.trim());
    for (const assignment of assignments) {
      const [lhsRaw, rhsRaw] = assignment.split('=').map((s) => s.trim());
      const attr = names[lhsRaw] || lhsRaw;

      const ifNotExistsAddMatch = rhsRaw.match(/^if_not_exists\(([^,]+),\s*([^)]+)\)\s*\+\s*([^\s+]+)$/);
      if (ifNotExistsAddMatch) {
        const baseAttr = names[ifNotExistsAddMatch[1].trim()] || ifNotExistsAddMatch[1].trim();
        const fallbackVal = values[ifNotExistsAddMatch[2].trim()];
        const incVal = values[ifNotExistsAddMatch[3].trim()];
        const currentVal = updated[baseAttr] !== undefined ? updated[baseAttr] : fallbackVal;
        updated[attr] = currentVal + incVal;
        continue;
      }

      const addMatch = rhsRaw.match(/^([^\s+]+)\s*\+\s*([^\s+]+)$/);
      if (addMatch) {
        const baseAttr = names[addMatch[1]] || addMatch[1];
        const incVal = values[addMatch[2]];
        updated[attr] = (updated[baseAttr] || 0) + incVal;
      } else {
        updated[attr] = clone(values[rhsRaw]);
      }
    }
    return updated;
  }

  async get({ TableName, Key }) {
    const table = this.ensureTable(TableName);
    const item = table.get(this.makeKey(Key.PK, Key.SK));
    return { Item: item ? clone(item) : undefined };
  }

  async put({ TableName, Item, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues }) {
    const table = this.ensureTable(TableName);
    const key = this.makeKey(Item.PK, Item.SK);
    const existing = table.get(key);

    if (!this.evaluateCondition(existing, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues)) {
      throw new ConditionalCheckFailedError();
    }

    table.set(key, clone(Item));
    return {};
  }

  async update({
    TableName,
    Key,
    UpdateExpression,
    ConditionExpression,
    ExpressionAttributeNames,
    ExpressionAttributeValues,
    ReturnValues
  }) {
    const table = this.ensureTable(TableName);
    const key = this.makeKey(Key.PK, Key.SK);
    const existing = table.get(key);

    if (!this.evaluateCondition(existing, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues)) {
      throw new ConditionalCheckFailedError();
    }

    const base = existing || { PK: Key.PK, SK: Key.SK };
    const updated = this.applyUpdateExpression(
      base,
      UpdateExpression,
      ExpressionAttributeNames,
      ExpressionAttributeValues
    );
    table.set(key, updated);

    if (ReturnValues === 'ALL_NEW') {
      return { Attributes: clone(updated) };
    }
    return {};
  }

  async delete({ TableName, Key, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues }) {
    const table = this.ensureTable(TableName);
    const key = this.makeKey(Key.PK, Key.SK);
    const existing = table.get(key);

    if (!this.evaluateCondition(existing, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues)) {
      throw new ConditionalCheckFailedError();
    }

    table.delete(key);
    return {};
  }

  async query({
    TableName,
    IndexName,
    KeyConditionExpression,
    FilterExpression,
    ExpressionAttributeNames = {},
    ExpressionAttributeValues = {},
    ScanIndexForward = true,
    Limit,
    ExclusiveStartKey
  }) {
    const table = this.ensureTable(TableName);
    const allItems = Array.from(table.values());

    let pkField = 'PK';
    let skField = 'SK';
    if (IndexName === 'GSI1') {
      pkField = 'GSI1PK';
      skField = 'GSI1SK';
    } else if (IndexName === 'GSI2') {
      pkField = 'GSI2PK';
      skField = 'GSI2SK';
    }

    const clauses = KeyConditionExpression.split(/\s+AND\s+/i).map((c) => c.trim());
    let matched = allItems.filter((item) => {
      for (const clause of clauses) {
        const beginsMatch = clause.match(/^begins_with\(([^,]+),\s*([^)]+)\)$/i);
        if (beginsMatch) {
          const attr = ExpressionAttributeNames[beginsMatch[1].trim()] || beginsMatch[1].trim();
          const prefix = ExpressionAttributeValues[beginsMatch[2].trim()];
          if (typeof item[attr] !== 'string' || !item[attr].startsWith(prefix)) {
            return false;
          }
          continue;
        }

        const eqMatch = clause.match(/^([^\s=]+)\s*=\s*([^\s]+)$/);
        if (eqMatch) {
          const attr = ExpressionAttributeNames[eqMatch[1]] || eqMatch[1];
          const val = ExpressionAttributeValues[eqMatch[2]];
          if (item[attr] !== val) {
            return false;
          }
          continue;
        }
      }
      return true;
    });

    if (FilterExpression) {
      const filterClauses = FilterExpression.split(/\s+AND\s+/i).map((c) => c.trim());
      matched = matched.filter((item) => {
        for (const fc of filterClauses) {
          const eqMatch = fc.match(/^([^\s=]+)\s*=\s*([^\s]+)$/);
          if (eqMatch) {
            const attr = ExpressionAttributeNames[eqMatch[1]] || eqMatch[1];
            const val = ExpressionAttributeValues[eqMatch[2]];
            if (item[attr] !== val) return false;
          }
          const neqMatch = fc.match(/^([^\s<>]+)\s*<>\s*([^\s]+)$/);
          if (neqMatch) {
            const attr = ExpressionAttributeNames[neqMatch[1]] || neqMatch[1];
            const val = ExpressionAttributeValues[neqMatch[2]];
            if (item[attr] === val) return false;
          }
        }
        return true;
      });
    }

    matched.sort((a, b) => {
      const aSk = String(a[skField] || '');
      const bSk = String(b[skField] || '');
      const cmp = aSk.localeCompare(bSk);
      return ScanIndexForward ? cmp : -cmp;
    });

    let startIndex = 0;
    if (ExclusiveStartKey) {
      const idx = matched.findIndex(
        (item) => item[pkField] === ExclusiveStartKey[pkField] && item[skField] === ExclusiveStartKey[skField]
      );
      if (idx >= 0) {
        startIndex = idx + 1;
      }
    }

    const effectiveLimit = Limit || matched.length;
    const page = matched.slice(startIndex, startIndex + effectiveLimit);
    const hasMore = startIndex + effectiveLimit < matched.length;
    const lastItem = page[page.length - 1];

    const result = {
      Items: page.map((item) => clone(item)),
      Count: page.length
    };

    if (hasMore && lastItem) {
      result.LastEvaluatedKey = {
        PK: lastItem.PK,
        SK: lastItem.SK,
        ...(IndexName ? { [pkField]: lastItem[pkField], [skField]: lastItem[skField] } : {})
      };
    }

    return result;
  }

  async transactWrite({ TransactItems }) {
    const snapshots = new Map();
    for (const [name, tableMap] of this.tables.entries()) {
      const copy = new Map();
      for (const [k, v] of tableMap.entries()) {
        copy.set(k, clone(v));
      }
      snapshots.set(name, copy);
    }

    const reasons = [];
    try {
      for (const entry of TransactItems) {
        try {
          if (entry.Put) {
            await this.put(entry.Put);
          } else if (entry.Update) {
            await this.update(entry.Update);
          } else if (entry.Delete) {
            await this.delete(entry.Delete);
          } else if (entry.ConditionCheck) {
            const { TableName, Key, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues } =
              entry.ConditionCheck;
            const table = this.ensureTable(TableName);
            const existing = table.get(this.makeKey(Key.PK, Key.SK));
            if (
              !this.evaluateCondition(existing, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues)
            ) {
              throw new ConditionalCheckFailedError();
            }
          }
          reasons.push({ Code: 'None' });
        } catch (err) {
          reasons.push({ Code: err.name === 'ConditionalCheckFailedException' ? 'ConditionalCheckFailed' : 'Error' });
          throw err;
        }
      }
      return {};
    } catch (err) {
      this.tables = snapshots;
      if (err.name === 'ConditionalCheckFailedException') {
        throw new TransactionCanceledError('Transaction cancelled due to conditional check failure', reasons);
      }
      throw err;
    }
  }
}

export const localStore = new LocalDynamoStore();
