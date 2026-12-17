/// <reference types="cypress" />
declare namespace Cypress {
  import { AccessLevel } from '@studio-lite/shared-code';
  import {
    UnitData, GroupData, WsData
  } from 'support/testData';
  import {
    UserData, WsSettings, CommentData, AccessUser, ReviewData, MyData
  } from './src/support/testData';
  import { UnitExport } from './src/e2e/api/api-settings.cy';

  interface Chainable {
    // Commands UI
    login(username: string, password: string): void;
    clickButton(buttonName: string): void;
    clickDialogButton(buttonName: string): void;
    clickButtonWithResponseCheck(text: string, code: number[], url: string, rest: string, alias: string): void;
    clickDataCyWithResponseCheck(data_cy: string, code: number[], url: string, rest: string, alias: string): void;
    clickDialogButtonWithResponseCheck(text: string, code: number[], url: string, rest: string, alias: string): void;
    loadModule(filename: string): void;
    selectModule(name: string): void;
    visitWs(ws: string): void;
    runUntracked(fn);
    findAdminGroupSettings(group: string): Chainable<JQuery<HTMLElement>>;
    findAdminSettings(): Chainable<JQuery<HTMLElement>>;
    translate(language: string): Chainable;
    resetDb(): Chainable<void>;
    getIFrameBody(selector): Chainable;
    // Commands API
    // commands-metadata.ts
    getRegistryAPI(token: string): Chainable<Response>; // 30
    getMetadataAPI(profile: string, token: string): Chainable<Response>; // 31
    updateGroupMetadataAPI(groupId: string, token: string): Chainable<Response>; // 32
    getVocabularyMetadataAPI(profile: string, token: string): Chainable<Response>; // 33
    updateWsMetadataAPI(wsId: string, settings: WsSettings, token: string): Chainable<Response>; // 34

    // commands-api.ts
    addFirstUserAPI(username: string, password: string): Chainable<Response>; // 1
    loginAPI(username: string, password: string, newSessionId?: string): Chainable<Response>; // 2
    refreshTokenAPI(refreshToken: string): Chainable<Response>; // 2a
    logoutAPI(token: string, refreshToken: string): Chainable<Response>; // 2b
    logoutSilentAPI(refreshToken: string): Chainable<Response>; // 2c
    getUserIdAPI(token: string): Chainable<Response>; // 3
    updatePasswordAPI(token: string, oldPass: string, newPass: string): Chainable<Response>; // 4
    loginWithKeycloakAPI(user: UserData): Chainable<Response>; // 5
    createUserAPI(userData: UserData, token: string): Chainable<Response>; // 6
    getUsersAPI(token: string): Chainable<Response>; // 7
    getUsersFullAPI(full: boolean, token: string): Chainable<Response>; // 8
    updateUserAPI(id:string, user: UserData, credentials: boolean, token: string, password?: string): Chainable<Response>; // 9
    deleteSessionAPI(userId: string, sessionId: string, token: string): Chainable<Response>; // 9a
    deleteOrphanedSessionsAPI(userId: string, token: string): Chainable<Response>; // 9b
    createGroupAPI(group: GroupData, token: string, settings?: unknown): Chainable<Response>; // 10
    getWsGroupsAPI(token: string): Chainable<Response>; // 12

    updateGroupAPI(groupId:string, newGroupName: string, token: string): Chainable<Response>; // 13
    setAdminsOfGroupAPI(userIds: string[], groupId: string, token: string): Chainable<Response>; // 14
    getAdminOfGroupAPI(groupId: string, token: string): Chainable<Response>; // 15
    createWsAPI(groupId: string, ws: WsData, token: string, extra?: object): Chainable<Response>; // 16
    moveWsAPI(ws: string | string[], newGroup: string, token: string): Chainable<Response>; // 17
    updateUsersOfWsAPI(wsId: string, level: AccessLevel, userId: string, token: string): Chainable<Response>; // 19
    updateUserListOfWsAPI(wsId: string, list: AccessUser[], token: string): Chainable<Response>; // 19a
    getUsersOfWsAPI(wsId: string, token: string): Chainable<Response>; // 20
    getWsByGroupAPI(groupId: string, token: string): Chainable<Response>; // 21
    addModuleAPI(module:string, token:string, types?: string[]): Chainable<Response>; // 22
    addModuleVersionAPI(module: string, version: string, token: string): Chainable<Response>; // 22a
    addModuleVersionsAtOnceAPI(module: string, versions: string[], token: string): Chainable<number[]>; // 22b
    getModulesAPI(token: string): Chainable<Response>; // 23
    getModuleAPI(module: string, token: string): Chainable<Response>; // 24
    setModuleHelpUrlAPI(key: string, helpUrl: string | null, token: string): Chainable<Response>; // 24a
    createUnitAPI(wsId: string, unit: UnitData, token: string): Chainable<Response>; // 25
    updateWsSettingsAPI(wsId: string, settings: WsSettings, token: string): Chainable<Response>; // 27
    getWsNormalAPI(wsId: string, token: string): Chainable<Response>; // 28
    getUsersByWsAPI(wsId: string, token: string): Chainable<Response>; // 29
    getUnitPropertiesAPI(wsId: string, unitId: string, token: string): Chainable<Response>; // 35
    updateUnitPropertiesAPI(wsId: string, unitId: string, entry: DefinitionUnit, token: string):
    Chainable<Response>; // 36
    getUnitsByWsAPI(wsId: string, token: string): Chainable<Response>; // 37
    getUnitsWithSubmissionsAPI(wsId: string, token: string): Chainable<Response>;
    getUserWorkspaceAPI(wsId: string, userId: string, token: string): Chainable<Response>;
    moveToAPI(wsOriginId:string, wsDestinyId: string, unitId:string, token:string):Chainable<Response>; // 38
    renameWsAPI(wsId: string, wsName: string, token: string): Chainable<Response>; // 39
    copyToAPI(wsDestinationId:string, copyUnit: CopyUnit, token:string): Chainable<Response>; // 40
    getGroupsOfWsAPI(wsId: string, token:string): Chainable<Response>; // 41
    updateGroupNameOfWsAPI(wsId: string, groupName:string, token:string): Chainable<Response>; // 42
    getUnitSchemeAPI(unitId: string, wsId: string, token: string): Chainable<Response>; // 43
    updateUnitVariablesAPI(
      unitId: string, wsId: string, variables: Record<string, unknown>[], token: string, withDefinition?: boolean
    ): Chainable<Response>;
    uploadUnitFilesAPI(wsId: string, fixtures: string[], token: string): Chainable<Response>;
    updateUnitDefinitionAPI(
      unitId: string,
      wsId: string,
      token: string,
      dependencies?: Record<'dependenciesToPlay' | 'dependenciesToEdit', { id: string; type: string }[]>,
      definitionType?: string
    ): Chainable<Response>; // 44
    getUnitDefinitionAPI(unitId: string, wsId: string, token: string): Chainable<Response>; // 45
    getUnitDefinitionSummaryAPI(unitId: string, wsId: string, token: string): Chainable<Response>; // 45a
    updateUnitSchemeAPI(unitId: string, wsId: string, token: string, scheme?: string): Chainable<Response>; // 46
    generateMetadataReportAPI(wsId: string, token:string): Chainable<Response>; // 47
    getWsSchemeAPI(wsId: string, token:string): Chainable<Response>; // 48
    getWsCodingBookAPI(units: string[], wsId: string, token:string): Chainable<Response>; // 49
    updateGroupPropertiesAPI(groupId: string, token:string): Chainable<Response>; // 50
    updateGroupSettingsAPI(groupId: string, settings: unknown, token: string): Chainable<Response>; // 50a
    getGroupPropertiesAPI(groupId: string, token:string): Chainable<Response>; // 51
    updateUnitStateAPI(wsId: string, unitId: string, state: string, token:string): Chainable<Response>; // 52
    getUnitMetadataAPI(wsId: string, unitId: string, token:string): Chainable<Response>; // 53
    dropboxWsAPI(wsId: string, wsDe: string, token:string): Chainable<Response>; // 54
    submitUnitsAPI(wsId: string, wsDe: string, unit:string, token:string): Chainable<Response>; // 55, 55a
    postCommentAPI(wsId: string, unitId: string, comment: CommentData, token:string): Chainable<Response>; // 56
    getCommentsAPI(wsId: string, unitId: string, token:string): Chainable<Response>; // 57
    updateCommentTimeAPI(wsId: string, unitId: string, comment: CommentData, token:string): Chainable<Response>; // 58
    getCommentTimeAPI(wsId: string, unitId: string, token:string): Chainable<Response>; // 59
    updateCommentAPI(wsId: string, unitId: string, commentId:string, comment: CommentData, token:string):
    Chainable<Response>; // 60
    deleteCommentAPI(wsId: string, unitId: string, commentId:string, token:string): Chainable<Response>; // 61
    patchCommentVisibilityAPI(wsId: string, unitId: string, commentId: string, hidden: boolean, userId: string,
      token: string): Chainable<Response>; // 61a
    requestWorkspaceAPI(method: string, path: string, token: string, body?: object): Chainable<Response>;
    voteCommentAPI(wsId: string, unitId: string, commentId: string, vote: 'up' | 'down' | null,
      token: string): Chainable<Response>; // 61b
    getCommentVotersAPI(wsId: string, unitId: string, commentId: string, token: string): Chainable<Response>; // 61c
    patchCommentItemsAPI(wsId: string, unitId: string, commentId: string, unitItemUuids: string[],
      token: string): Chainable<Response>; // 61d
    setUsersOfWsAPI(wsId: string, users: AccessUser[], token: string): Chainable<Response>; // 19b
    addReviewAPI(wsId:string, reviewName: string, token:string): Chainable<Response>; // 62
    getReviewAPI(wsId:string, reviewId:string, token:string): Chainable<Response>; // 63
    updateReviewAPI(wsId:string, review: ReviewData, token:string): Chainable<Response>; // 64
    setReviewPasswordAPI(wsId: string, review: ReviewData, password: string, token: string):
    Chainable<Response>; // 64a
    getAllReviewAPI(wsId:string, token:string): Chainable<Response>; // 65
    getReviewWindowAPI(reviewId:string, token:string): Chainable<Response>; // 66
    getReviewAsReviewerAPI(reviewId: string, token: string): Chainable<Response>;
    // eslint-disable-next-line max-len
    voteCommentReviewAPI(reviewId: string, unitId: string, commentId: string, vote: 'up' | 'down' | null, token: string): Chainable<Response>;
    getReviewPropertiesAPI(reviewId:string, unitId:string, token:string): Chainable<Response>; // 67
    getReviewDefinitionAPI(reviewId:string, unitId:string, token:string): Chainable<Response>; // 68
    getReviewSchemeAPI(reviewId:string, unitId:string, token:string): Chainable<Response>; // 69
    createCommentReviewAPI(reviewId:string, unitId: string, c:CommentData, token:string): Chainable<Response>; // 70
    getCommentReviewAPI(reviewId:string, unitId: string, token:string): Chainable<Response>; // 71
    // eslint-disable-next-line max-len
    updateCommentReviewAPI(reviewId:string, unitId: string, commentId:string, c:CommentData, token:string): Chainable<Response>; // 72
    deleteCommentReviewAPI(reviewId:string, unitId: string, commentId:string, token: string): Chainable<Response> // 73
    deleteReviewAPI(wsId:string, reviewId:string, token:string): Chainable<Response> // 74
    getWsForUserAPI(wsId:string, userId:string, token:string): Chainable<Response> // 75
    getReportAPI(token: string): Chainable<Response> // 76
    getGroupReportAPI(groupId: string, token: string): Chainable<Response>; // 77
    downloadWsUnitsAPI(wsId: string, downloadQuery: string, token: string): Chainable<Response>; // 78
    deleteUnitsAPI(ids: string[], wsId: string, token: string): Chainable<Response>; // 79
    getMyData(token:string): Chainable<Response>; // 80
    updateMyData(token:string, data:MyData): Chainable<Response>; // 81
    getWsByUserAPI(groupId: string, id: string, token: string): Chainable<Response>; // 82
    // eslint-disable-next-line max-len
    updateWsByUserAPI(id: string, groupId: string, levels: number[], wsIds: string[], token: string): Chainable<Response>; // 83
    uploadUnitsAPI(wsId: string, filename:string, token:string): Chainable<Response>; // 84
    exportUnitsAPI(wsId: string, downloadQuery: string, token: string): Chainable<Response>;
    importUnitsAPI(wsId: string, zipContent: string, token: string): Chainable<Response>;
    getUnitExportContentsAPI(wsId: string, token: string): Chainable<Response>;
    getAdminUnitsAPI(token: string): Chainable<Response>;
    getAdminWorkspacesAPI(token: string): Chainable<Response>;
    getAdminUnitItemsAPI(token: string): Chainable<Response>;
    getGroupsByUserAPI(id: string, token: string): Chainable<Response>; // 85
    updateGroupsByUserAPI(id: string, groupIds: string[], token: string): Chainable<Response>; // 86
    deleteWsAPI(qs: string[], token: string): Chainable<Response>; // 87
    deleteGroupsAPI(qs: string[], token: string): Chainable<Response>; // 88
    deleteModulesAPI(modules: string[], token: string): Chainable<Response>; // 89
    deleteUsersAPI(qs: string[], token: string): Chainable<Response>; // 90

    getSettingConfigAPI(token:string): Chainable<Response>; // 100
    updateSettingConfigAPI(token:string, hour: number): Chainable<Response>; // 101
    patchSettingConfigAPI(config: object, token: string): Chainable<Response>; // 101
    patchSettingEffectsAPI(effects: { snowfall: boolean }, token: string): Chainable<Response>;
    getSettingUnitValidationAPI(token: string): Chainable<Response>;
    patchSettingUnitValidationAPI(validation: object, token: string): Chainable<Response>;
    getSettingLogoAPI(token:string): Chainable<Response>; // 102
    updateSettingLogoAPI(token:string, color: string): Chainable<Response>; // 103
    getSettingUnitExportAPI(token:string): Chainable<Response>; // 104
    updateSettingUnitExportAPI(token:string, unitExport:UnitExport): Chainable<Response>; // 105
    getSettingMissingProfilesAPI(token:string): Chainable<Response>; // 106
    updateSettingMissingProfilesAPI(token:string, profile:string): Chainable<Response>; // 107
    addPackageAPI(
      resource:string,
      token:string,
      options?: { fileName?: string; packageName?: string; overwrite?: boolean }
    ): Chainable<Response>; // 108
    getPackageAPI(token:string): Chainable<Response>; // 109
    deletePackageAPI(token:string, packageId:string): Chainable<Response>; // 110
    patchPackageNameAPI(packageId: string, packageName: string, token: string): Chainable<Response>; // 110a
    getPackageDefaultsAPI(token: string): Chainable<Response>; // 110a
    setPackageDefaultsAPI(defaults: Record<string, string>, token: string): Chainable<Response>; // 110a
    getPackageGroupsAPI(token: string): Chainable<Response>; // 110a
    getWsPackageNamesAPI(wsId: string, token: string): Chainable<Response>; // 110a
    getWsPackageFileAPI(wsId: string, path: string): Chainable<Response>; // 110a
    getEmailTemplateAPI(token: string): Chainable<Response>; // 111
    patchEmailTemplateAPI(template: object, token: string): Chainable<Response>; // 111
    getProfilesRegistryAPI(token: string): Chainable<Response>; // 112
    patchProfilesRegistryAPI(registry: { csvUrl: string }, token: string): Chainable<Response>; // 112
    getRichNoteTagsAPI(token: string, groupId?: string): Chainable<Response>; // 113
    getRichNoteTagsConfigAPI(token: string): Chainable<Response>; // 114
    patchRichNoteTagsConfigAPI(tags: string | string[] | object[], token: string): Chainable<Response>; // 114
    postActivityAPI(token: string): Chainable<Response>;
    getGroupUnitsAPI(groupId: string, token: string): Chainable<Response>;
    getGroupUnitItemsAPI(groupId: string, token: string): Chainable<Response>;
    patchUnitsGroupNameAPI(wsId: string, name: string, unitIds: string[], token: string): Chainable<Response>;
    renameUnitGroupAPI(wsId: string, name: string, newName: string, token: string): Chainable<Response>;
    downloadUnitsByPostAPI(wsId: string, downloadQuery: string, token: string): Chainable<Response>;
    getUnitItemsAPI(wsId: string, unitId: string, token: string, withoutMetadata?: boolean): Chainable<Response>;
    getUnitItemCommentsAPI(wsId: string, unitId: string, token: string): Chainable<Response>;
    getUnitRichNotesAPI(wsId: string, unitId: string, token: string): Chainable<Response>;
    setReviewConfigAPI(
      wsId: string,
      review: ReviewData,
      reviewConfig: Record<string, boolean>,
      token: string
    ): Chainable<Response>;
    getReviewUnitItemsAPI(
      reviewId: string,
      unitId: string,
      token: string,
      withoutMetadata?: boolean
    ): Chainable<Response>;
    getReviewCommentVotersAPI(reviewId: string, unitId: string, commentId: string, token: string): Chainable<Response>;
  }
}
