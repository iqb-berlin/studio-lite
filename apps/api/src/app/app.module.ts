import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { JWT_EXPIRES_IN } from './app.constants';
import { AppController } from './controllers/app.controller';
import { AppVersionProvider } from './guards/app-version.guard';
import { WorkspacesController } from './controllers/workspaces.controller';
import { WorkspaceAccessController } from './controllers/workspace-access.controller';
import { WorkspaceGroupsController } from './controllers/workspace-groups.controller';
import { SettingController } from './controllers/setting.controller';
import { OutdatedFrontendController } from './controllers/outdated-frontend.controller';
import { ReviewController } from './controllers/review.controller';
import { MetadataController } from './controllers/metadata.controller';
import { WorkspaceGroupController } from './controllers/workspace-group.controller';
import { WorkspaceUnitController } from './controllers/workspace-unit.controller';
import { WorkspaceController } from './controllers/workspace.controller';
import { WorkspaceReviewController } from './controllers/workspace-review.controller';
import { AuthService } from './services/auth.service';
import { SessionCleanupService } from './services/session-cleanup.service';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import User from './entities/user.entity';
import KeycloakUser from './entities/keycloak-user.entity';
import Workspace from './entities/workspace.entity';
import Unit from './entities/unit.entity';
import WorkspaceGroup from './entities/workspace-group.entity';
import WorkspaceUser from './entities/workspace-user.entity';
import WorkspaceGroupAdmin from './entities/workspace-group-admin.entity';
import VeronaModule from './entities/verona-module.entity';
import UnitDefinition from './entities/unit-definition.entity';
import UnitComment from './entities/unit-comment.entity';
import UnitCommentVote from './entities/unit-comment-vote.entity';
import UnitDropBoxHistory from './entities/unit-drop-box-history.entity';
import MetadataProfile from './entities/metadata-profile.entity';
import MetadataVocabulary from './entities/metadata-vocabulary.entity';
import MetadataProfileRegistry from './entities/metadata-profile-registry.entity';
import RegisteredMetadataProfile from './entities/registered-metadata-profile.entity';
import UnitUser from './entities/unit-user.entity';
import Setting from './entities/setting.entity';
import ResourcePackage from './entities/resource-package.entity';
import Review from './entities/review.entity';
import ReviewUnit from './entities/review-unit.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { UsedRefreshToken } from './entities/used-refresh-token.entity';
import UserSession from './entities/user-session.entity';
import { UnitLock } from './entities/unit-lock.entity';
import { UnitLockService } from './services/unit-lock.service';
import { WorkspaceUnitLockController } from './controllers/workspace-unit-lock.controller';
import { MyUnitLockController } from './controllers/my-unit-lock.controller';
import { ResourcePackageService } from './services/resource-package.service';
import { UsersService } from './services/users.service';
import { WorkspaceService } from './services/workspace.service';
import { WorkspaceImportService } from './services/workspace-import.service';
import { WorkspaceGroupService } from './services/workspace-group.service';
import { WorkspaceUserService } from './services/workspace-user.service';
import { UnitService } from './services/unit.service';
import { UnitCommentService } from './services/unit-comment.service';
import { MetadataProfileService } from './services/metadata-profile.service';
import { MetadataVocabularyService } from './services/metadata-vocabulary.service';
import { RegisteredMetadataProfileService } from './services/registered-metadata-profile.service';
import { UnitUserService } from './services/unit-user.service';
import { VeronaModulesService } from './services/verona-modules.service';
import { SettingService } from './services/setting.service';
import { ReviewService } from './services/review.service';
import { WorkspaceUnitCommentController } from './controllers/workspace-unit-comment.controller';
import { ReviewUnitController } from './controllers/review-unit.controller';
import { ReviewUnitCommentController } from './controllers/review-unit-comment.controller';
import { VeronaModuleController } from './controllers/verona-module.controller';
import { ResourcePackageController } from './controllers/resource-package.controller';
import { WorkspaceResourcePackageController } from './controllers/workspace-resource-package.controller';
import { UsersController } from './controllers/users.controller';
import { WorkspaceGroupUserController } from './controllers/workspace-group-user.controller';
import { WorkspaceUnitItemController } from './controllers/workspace-unit-item.controller';
import { UnitItemService } from './services/unit-item.service';
import UnitItem from './entities/unit-item.entity';
import UnitItemMetadata from './entities/unit-item-metadata.entity';
import UnitMetadata from './entities/unit-metadata.entity';
import { UnitItemMetadataService } from './services/unit-item-metadata.service';
import { UnitItemMetadataController } from './controllers/unit-item-metadata.controller';
import { UnitMetadataService } from './services/unit-metadata.service';
import { UnitDefinitionService } from './services/unit-definition.service';
import UnitMetadataToDelete from './entities/unit-metadata-to-delete.entity';
import { UnitMetadataToDeleteService } from './services/unit-metadata-to-delete.service';
import { ItemCommentService } from './services/item-comment.service';
import UnitCommentUnitItem from './entities/unit-comment-unit-item.entity';
import { ReviewUnitItemController } from './controllers/review-unit-item.controller';
import { HttpExceptionFilter } from './exceptions/http-exception.filter';
import { UnitsController } from './controllers/units.controller';
import { UnitItemsController } from './controllers/unit-items.controller';
import { WriteOrGroupAdminAccessGuard } from './guards/write-or-group-admin-access.guard';
import { ReadOrGroupAdminAccessGuard } from './guards/read-or-group-admin-access.guard';
import { ManageOrGroupAdminAccessGuard } from './guards/manage-or-group-admin-access.guard';
import { ActivityInterceptor } from './interceptors/activity.interceptor';
import { ValueTooLongInterceptor } from './interceptors/value-too-long.interceptor';

// Unit rich notes
import UnitRichNote from './entities/unit-rich-note.entity';
import UnitRichNoteUnitItem from './entities/unit-rich-note-unit-item.entity';
import { UnitRichNoteService } from './services/unit-rich-note.service';
import { ItemRichNoteService } from './services/item-rich-note.service';
import { WorkspaceUnitRichNoteController } from './controllers/workspace-unit-rich-note.controller';

/** Every entity of the database, for the connection and for the repositories injected from it. */
const ENTITIES = [
  User,
  KeycloakUser,
  Workspace,
  WorkspaceGroup,
  WorkspaceUser,
  UnitDefinition,
  VeronaModule,
  ResourcePackage,
  Setting,
  Unit,
  UnitComment,
  UnitCommentVote,
  UnitCommentUnitItem,
  UnitRichNote,
  UnitRichNoteUnitItem,
  UnitDropBoxHistory,
  MetadataProfile,
  MetadataVocabulary,
  MetadataProfileRegistry,
  RegisteredMetadataProfile,
  UnitUser,
  WorkspaceGroupAdmin,
  Review,
  ReviewUnit,
  RefreshToken,
  UsedRefreshToken,
  UserSession,
  UnitLock,
  UnitItem,
  UnitItemMetadata,
  UnitMetadata,
  UnitMetadataToDelete
];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env.dev',
      cache: true
    }),
    PassportModule,
    JwtModule.registerAsync({
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: JWT_EXPIRES_IN }
      }),

      inject: [ConfigService]
    }),
    HttpModule,
    ScheduleModule.forRoot(),
    User,
    KeycloakUser,
    Workspace,
    Unit,
    WorkspaceGroup,
    WorkspaceUser,
    WorkspaceGroupAdmin,
    VeronaModule,
    UnitDefinition,
    UnitComment,
    UnitCommentVote,
    UnitCommentUnitItem,
    UnitRichNote,
    UnitRichNoteUnitItem,
    UnitDropBoxHistory,
    MetadataProfile,
    MetadataVocabulary,
    MetadataProfileRegistry,
    RegisteredMetadataProfile,
    UnitUser,
    Setting,
    ResourcePackage,
    Review,
    ReviewUnit,
    UserSession,
    UnitItem,
    UnitItemMetadata,
    UnitMetadata,
    UnitMetadataToDelete,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('POSTGRES_HOST'),
        port: +configService.get<number>('POSTGRES_PORT'),
        username: configService.get('POSTGRES_USER'),
        password: configService.get('POSTGRES_PASSWORD'),
        database: configService.get('POSTGRES_DB'),
        entities: ENTITIES,
        synchronize: false
      }),
      inject: [ConfigService]
    }),
    TypeOrmModule.forFeature(ENTITIES),
    MulterModule
  ],
  controllers: [
    AppController,
    WorkspacesController,
    WorkspaceAccessController,
    UsersController,
    WorkspaceGroupUserController,
    WorkspaceGroupsController,
    UnitsController,
    UnitItemsController,
    SettingController,
    OutdatedFrontendController,
    ResourcePackageController,
    WorkspaceResourcePackageController,
    VeronaModuleController,
    WorkspaceController,
    WorkspaceUnitController,
    WorkspaceUnitCommentController,
    WorkspaceUnitRichNoteController,
    WorkspaceUnitLockController,
    MyUnitLockController,
    WorkspaceReviewController,
    ReviewController,
    ReviewUnitController,
    ReviewUnitCommentController,
    ReviewUnitItemController,
    MetadataController,
    WorkspaceGroupController,
    WorkspaceUnitItemController,
    UnitItemMetadataController
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ActivityInterceptor
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ValueTooLongInterceptor
    },

    AppVersionProvider,
    AuthService,
    SessionCleanupService,
    LocalStrategy,
    JwtStrategy,
    ResourcePackageService,
    UsersService,
    WorkspaceService,
    WorkspaceImportService,
    WorkspaceGroupService,
    WorkspaceUserService,
    UnitService,
    UnitCommentService,
    UnitRichNoteService,
    UnitLockService,
    ItemRichNoteService,
    MetadataProfileService,
    ItemCommentService,
    MetadataVocabularyService,
    RegisteredMetadataProfileService,
    UnitUserService,
    VeronaModulesService,
    SettingService,
    ReviewService,
    UnitItemService,
    UnitItemMetadataService,
    UnitMetadataService,
    UnitDefinitionService,
    UnitMetadataToDeleteService,
    WriteOrGroupAdminAccessGuard,
    ReadOrGroupAdminAccessGuard,
    ManageOrGroupAdminAccessGuard
  ],
  exports: [AppVersionProvider]
})
export class AppModule {}
