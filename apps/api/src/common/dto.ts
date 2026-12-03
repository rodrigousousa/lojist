import { createZodDto } from 'nestjs-zod';
import * as s from '@lojist/shared';

// DTOs gerados a partir dos schemas Zod compartilhados com o frontend.
// A mesma regra de validação vale na API, na web e no mobile.
export class LoginDto extends createZodDto(s.loginSchema) {}
export class ChangePasswordDto extends createZodDto(s.changePasswordSchema) {}
export class CreateUserDto extends createZodDto(s.createUserSchema) {}
export class UpdateUserDto extends createZodDto(s.updateUserSchema) {}
export class RoleDto extends createZodDto(s.roleSchema) {}
export class BranchDto extends createZodDto(s.branchSchema) {}
export class CompanySettingsDto extends createZodDto(s.companySettingsSchema) {}
export class PurchasePolicyDto extends createZodDto(s.purchasePolicySchema) {}
export class EvaluationDto extends createZodDto(s.evaluationSchema) {}
export class EvaluationListQueryDto extends createZodDto(s.evaluationListQuerySchema) {}
export class ConvertEvaluationDto extends createZodDto(s.convertEvaluationSchema) {}
export class VehicleDto extends createZodDto(s.vehicleSchema) {}
export class UpdateVehicleDto extends createZodDto(s.updateVehicleSchema) {}
export class VehicleListQueryDto extends createZodDto(s.vehicleListQuerySchema) {}
export class TransferVehicleDto extends createZodDto(s.transferVehicleSchema) {}
export class PlanDto extends createZodDto(s.planSchema) {}
export class CreateCompanyDto extends createZodDto(s.createCompanySchema) {}
export class UpdateCompanyStatusDto extends createZodDto(s.updateCompanyStatusSchema) {}
export class UpdateCompanyPlanDto extends createZodDto(s.updateCompanyPlanSchema) {}
