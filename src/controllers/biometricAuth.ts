import { Request, Response, } from 'express';
import { handleError } from '../errors/handle-error';
import { AuthRequest } from '../middlewares/auth';
import {
    generatePasskeyRegistrationOptionSevice,
    verifyPasskeyService,
    generatePasskeyAuthenticationOptionService,
    verifyPasskeyAuthenticationService
} from '../services/biometricAuth';
import { badRequest } from '../utils/validation';


export const generatePasskeyRegistrationOptions = async (req: AuthRequest, res: Response) => {
    try {

        const userId = req?.payload?.userId as string;
        const options =
            await generatePasskeyRegistrationOptionSevice(userId);

        return res.status(200).json({
            success: true,
            message: "Registration options generated successfully.",
            options,
        });
    } catch (err: any) {
        console.log(err)
        handleError(err, res);
    }
};


export const verifyPasskeyRegistration = async (req: AuthRequest, res: Response) => {
    try {

        const userId = req?.payload?.userId as string;
        const data = req.body;
        const passkey = await verifyPasskeyService(
            userId, data
        );

        return res.status(201).json({
            success: true,
            message: "Fingerprint login enabled successfully.",
            data: passkey,
        });

    } catch (err: any) {
        console.log(err)
        handleError(err, res);
    }
};


export const generateAuthPasskeyOptions = async (req: AuthRequest, res: Response) => {
    try {
        const data = req.body;
        const requiredField: string[] = ["userId"];
        const errorMsg: { error: string } | null = badRequest(data, requiredField);
        if (errorMsg) return res.status(400).json(errorMsg);
        const passkeyOptions = (
            await generatePasskeyAuthenticationOptionService(data.userId)
        );

        return res.status(201).json({
            success: true,
            message: "Fingerprint login options created successfully.",
            data: passkeyOptions,
        });

    } catch (err: any) {
        console.log(err)
        handleError(err, res);
    }
};


export const verifyAuthPasskey = async (req: Request, res: Response) => {
    try {
        const data = req.body;
        const response = await verifyPasskeyAuthenticationService(
            data
        );

        return res.status(201).json(response);

    } catch (err: any) {
        console.log(err)
        handleError(err, res);
    }
};