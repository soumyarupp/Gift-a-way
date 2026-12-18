/**
 * Removes internal DynamoDB partition/sort/GSI key attributes from domain records
 * before returning them to services and API controllers.
 */
export const stripDynamoKeys = (item) => {
  if (!item) return null;
  const clean = { ...item };
  delete clean.PK;
  delete clean.SK;
  delete clean.GSI1PK;
  delete clean.GSI1SK;
  delete clean.GSI2PK;
  delete clean.GSI2SK;
  delete clean.entityType;
  return clean;
};
