import { useConfigRow } from "./useConfigRow";
import { emptyMedicineUnitConfig, type MedicineUnitConfig } from "@/medicine-units/config";

export const useMedicineUnitConfig = (): MedicineUnitConfig =>
    useConfigRow("medicine_unit_config", "main", emptyMedicineUnitConfig);
