export declare function makeFakeCache(): {
    counts: Map<string, number>;
    incrementWindow: jest.Mock<Promise<number>, [key: string], any>;
};
