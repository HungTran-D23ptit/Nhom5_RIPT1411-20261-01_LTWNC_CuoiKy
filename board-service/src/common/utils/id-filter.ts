import { ObjectId } from 'mongodb';

export function idFilter(value: string): { $in: Array<string | ObjectId> } {
  const values: Array<string | ObjectId> = [value];
  if (ObjectId.isValid(value)) {
    values.push(new ObjectId(value));
  }
  return { $in: values };
}

export function idToString(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value instanceof ObjectId) {
    return value.toHexString();
  }
  return String(value);
}
