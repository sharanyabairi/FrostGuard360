import { TripConflictError } from "./trip-validation.js";

function tripFromRow(row, includeAnalysis) {
  if (!row) return null;
  const result = {
    id: row.id,
    pickup: row.pickup,
    destination: row.destination,
    travelDate: row.travel_date,
    departureTime: row.departure_time,
    direction: row.direction,
    vehicle: {
      type: row.vehicle_type,
      typeLabel: row.vehicle_type_label,
      fuelType: row.fuel_type,
      brand: row.vehicle_brand,
      model: row.vehicle_model
    },
    travellers: {
      total: row.total_travellers,
      adults: row.adults,
      children: row.children,
      seniorCitizens: row.senior_citizens,
      specialAssistance: row.special_assistance
    },
    preferences: {
      type: row.trip_preference,
      additionalRequirements: row.additional_requirements
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
  if (includeAnalysis) result.analysis = JSON.parse(row.analysis_json);
  return result;
}

function parameters(record) {
  const { trip } = record;
  return [
    record.id,
    trip.pickup,
    trip.destination,
    trip.travelDate,
    trip.departureTime,
    trip.direction,
    trip.vehicle.type,
    trip.vehicle.typeLabel,
    trip.vehicle.fuelType,
    trip.vehicle.brand,
    trip.vehicle.model,
    trip.travellers.total,
    trip.travellers.adults,
    trip.travellers.children,
    trip.travellers.seniorCitizens,
    trip.travellers.specialAssistance,
    trip.preferences.type,
    trip.preferences.additionalRequirements,
    JSON.stringify(record.analysis)
  ];
}

export class TripRepository {
  constructor(database, { clock = () => new Date() } = {}) {
    this.database = database;
    this.clock = clock;
    this.insertStatement = database.prepare(`
      INSERT INTO trips (
        id, pickup, destination, travel_date, departure_time, direction,
        vehicle_type, vehicle_type_label, fuel_type, vehicle_brand, vehicle_model,
        total_travellers, adults, children, senior_citizens, special_assistance,
        trip_preference, additional_requirements, analysis_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    this.updateStatement = database.prepare(`
      UPDATE trips SET
        pickup = ?, destination = ?, travel_date = ?, departure_time = ?, direction = ?,
        vehicle_type = ?, vehicle_type_label = ?, fuel_type = ?, vehicle_brand = ?, vehicle_model = ?,
        total_travellers = ?, adults = ?, children = ?, senior_citizens = ?, special_assistance = ?,
        trip_preference = ?, additional_requirements = ?, analysis_json = ?, updated_at = ?
      WHERE id = ?
    `);
    this.getStatement = database.prepare("SELECT * FROM trips WHERE id = ?");
    this.listStatement = database.prepare(`
      SELECT id, pickup, destination, travel_date, departure_time, direction,
        vehicle_type, vehicle_type_label, fuel_type, vehicle_brand, vehicle_model,
        total_travellers, adults, children, senior_citizens, special_assistance,
        trip_preference, additional_requirements, created_at, updated_at
      FROM trips
      ORDER BY updated_at DESC, created_at DESC, id DESC
    `);
    this.deleteStatement = database.prepare("DELETE FROM trips WHERE id = ?");
  }

  listTrips() {
    return this.listStatement.all().map(row => tripFromRow(row, false));
  }

  getTrip(id) {
    return tripFromRow(this.getStatement.get(id), true);
  }

  createTrip(record) {
    const now = this.clock().toISOString();
    try {
      this.insertStatement.run(...parameters(record), now, now);
    } catch (error) {
      if (error?.code === "SQLITE_CONSTRAINT_PRIMARYKEY" || error?.code === "SQLITE_CONSTRAINT_UNIQUE") {
        throw new TripConflictError();
      }
      throw error;
    }
    return this.getTrip(record.id);
  }

  updateTrip(id, record) {
    const now = this.clock().toISOString();
    const values = parameters(record);
    const result = this.updateStatement.run(...values.slice(1), now, id);
    return result.changes ? this.getTrip(id) : null;
  }

  deleteTrip(id) {
    return this.deleteStatement.run(id).changes > 0;
  }
}
