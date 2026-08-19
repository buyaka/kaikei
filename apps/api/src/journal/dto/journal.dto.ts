import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { JournalType, MovementSide } from '../../generated/prisma/enums';

export class JournalLineDto {
  @IsString()
  @IsNotEmpty()
  accountId!: string;

  @IsEnum(MovementSide)
  side!: MovementSide;

  @IsNumberString()
  @IsNotEmpty()
  amount!: string;

  @IsOptional()
  @IsString()
  memo?: string;

  @IsOptional()
  @IsString()
  counterpartyId?: string;

  @IsOptional()
  @IsString()
  inventoryItemId?: string;

  @IsOptional()
  @IsNumberString()
  quantity?: string;

  @IsOptional()
  @IsNumberString()
  unitCost?: string;

  @IsOptional()
  @IsString()
  fixedAssetId?: string;

  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class CreateJournalDto {
  @IsDateString()
  date!: string;

  @IsOptional()
  @IsEnum(JournalType)
  type?: JournalType;

  @IsString()
  description!: string;

  @IsOptional()
  @IsString()
  branchId?: string;

  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => JournalLineDto)
  lines!: JournalLineDto[];
}

export class JournalQueryDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsEnum(JournalType)
  type?: JournalType;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
