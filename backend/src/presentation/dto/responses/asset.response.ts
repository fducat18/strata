import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssetTypeResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() label!: string;
  @ApiProperty() group!: string;
}

export class CategoryNestedResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  parentId!: string | null;
}

export class TagNestedResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class AssetSnapshotNestedResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() value!: string;
  @ApiProperty() observedAt!: string;
}

export class AssetResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  quantity!: string | null;
  @ApiProperty() disposed!: boolean;
  @ApiProperty() assetTypeId!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
  @ApiPropertyOptional({ type: AssetTypeResponseDto, nullable: true })
  assetType!: AssetTypeResponseDto | null;
  @ApiProperty({ type: [CategoryNestedResponseDto] })
  categories!: CategoryNestedResponseDto[];
  @ApiProperty({ type: [TagNestedResponseDto] })
  tags!: TagNestedResponseDto[];
  @ApiPropertyOptional({ type: String, nullable: true })
  currentValue!: string | null;
  @ApiProperty({ type: [AssetSnapshotNestedResponseDto] })
  snapshots!: AssetSnapshotNestedResponseDto[];
  /** ISO date string derived from the ACQUIRE transaction, if present. */
  @ApiPropertyOptional({ type: String, nullable: true })
  acquisitionDate?: string | null;
  /** ISO date string derived from the DISPOSE transaction; null while the asset is held. */
  @ApiPropertyOptional({ type: String, nullable: true })
  disposalDate?: string | null;
}
