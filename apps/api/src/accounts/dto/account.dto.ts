import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { AccountClass, AccountKind, NormalBalance } from '../../generated/prisma/enums';

export class CreateAccountDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  name!: string;

  @IsString()
  nameMn!: string;

  @IsEnum(AccountClass)
  class!: AccountClass;

  @IsEnum(AccountKind)
  kind!: AccountKind;

  @IsEnum(NormalBalance)
  normalBalance!: NormalBalance;

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsOptional()
  @IsBoolean()
  isPostable?: boolean;
}

export class UpdateAccountDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  nameMn?: string;

  @IsOptional()
  @IsEnum(AccountKind)
  kind?: AccountKind;

  @IsOptional()
  @IsBoolean()
  isPostable?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
