const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** False for an address that was cut short or mistyped, which the database would refuse. */
export const isUuid = (id: string) => UUID.test(id)
