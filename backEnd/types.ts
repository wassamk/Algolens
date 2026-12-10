import {algorithmSchema} from './models/Algorithm.ts'
import {algorithmParameterSchema} from './models/AlgorithmParameter.ts'
import {auditLogSchema} from './models/AuditLog.ts'
import {topicSchema} from './models/Topic.ts'
import {userSchema} from './models/User.ts'
import {sessionSchema} from './models/Session.ts'
import {accountSchema} from './models/Account.ts'
import {verificationSchema} from './models/Verification.ts'
import {twoFactorSchema} from './models/TwoFactor.ts'
import {bookmarkSchema} from './models/Bookmark.ts'
import {courseSchema} from './models/Course.ts'
import {datasetSchema} from './models/Dataset.ts'
import {feedbackSchema} from './models/Feedback.ts'
import {presetExampleSchema} from './models/PresetExample.ts'
import {simulationRunSchema} from './models/SimulationRun.ts'
import {exportSchema} from './models/Export.ts'
import {InferSchemaType} from 'mongoose'

export type Algorithm = InferSchemaType<typeof algorithmSchema>  
export type AlgorithmParameter = InferSchemaType<typeof algorithmParameterSchema>
export type AuditLog = InferSchemaType<typeof auditLogSchema>
export type Topic = InferSchemaType<typeof topicSchema>
export type User = InferSchemaType<typeof userSchema>
export type Session = InferSchemaType<typeof sessionSchema>
export type Account = InferSchemaType<typeof accountSchema>
export type Verification = InferSchemaType<typeof verificationSchema>
export type TwoFactor = InferSchemaType<typeof twoFactorSchema>
export type Bookmark = InferSchemaType<typeof bookmarkSchema>
export type Course = InferSchemaType<typeof courseSchema>
export type Dataset = InferSchemaType<typeof datasetSchema>
export type Feedback = InferSchemaType<typeof feedbackSchema>
export type PresetExample = InferSchemaType<typeof presetExampleSchema>
export type SimulationRun = InferSchemaType<typeof simulationRunSchema>
export type Export = InferSchemaType<typeof exportSchema>
